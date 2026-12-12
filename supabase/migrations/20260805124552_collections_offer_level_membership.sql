-- Rebuilds how a collection decides what is in it, and what it looks like.
--
-- Measured before this migration, on eph:
--
--   Hot Deals          flash_sale  auto_rules {"has_discount": true}  1 member
--   Customer Favorites automatic   auto_rules null                   5 members
--   New Arrivals       automatic   auto_rules null                   5 members
--
-- The last two returned the IDENTICAL five products in identical order — every
-- product in the catalogue, cheapest first. The cause is an OR chain that reads
-- inside the jsonb:
--
--   col.auto_rules IS NULL
--     OR ((col.auto_rules ->> 'has_discount')::boolean) IS DISTINCT FROM true
--     OR plp.discount_badge IS NOT NULL
--
-- A null `auto_rules` short-circuits the whole predicate to true, so the
-- collection matches everything. "New Arrivals" was the cheapest eight products
-- and had never been sorted by recency; "Customer Favorites" had never seen a
-- favourite. The homepage rendered the same rail twice under two names.
--
-- `collection_items` — the manual path — held ZERO rows, so every collection was
-- riding the broken automatic branch. And the same OR chain existed a second
-- time inside `collection_product_ids()`, so the bug had two homes and one fix
-- would have missed one.
--
-- THE SHAPE OF THE FIX: `auto_rules` goes away entirely. A jsonb column that SQL
-- reads inside of is a predicate, and a predicate that is not type-checked is a
-- predicate that can be null-shorted. Rules become branches of the `type` enum
-- instead, one per rule, in one view. The trade is deliberate: a new COLLECTION
-- is now a row, while a new RULE is a migration — which is correct, because a
-- new rule is new logic, and pretending otherwise is the mistake `auto_rules`
-- made.

-- ─────────────────────────────────────────────────────────────────────────────
-- Membership is offer-level and literal
-- ─────────────────────────────────────────────────────────────────────────────
-- `collection_items` keyed membership by product, but a card is one OFFER, so a
-- product-level row could not say WHICH offer earned the badge. There is no
-- product/offer duality to model here: putting "all iPhone 15 Pros" on sale is a
-- pricing action on offers, so membership follows from the discount rather than
-- causing it. Bulk authoring stays an admin gesture that expands product →
-- offers at write time, which keeps stored membership literal and every
-- consuming query a plain join.
--
-- Accepted consequence: a NEW offer on an already-collected product does not
-- join itself. Inclusion is deliberate.

create table if not exists public.collection_offers (
  collection_id uuid    not null references public.collections (id) on delete cascade,
  offer_id      uuid    not null references public.offers (id)      on delete cascade,
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  primary key (collection_id, offer_id)
);

comment on table public.collection_offers is
  'Literal, offer-level collection membership. Only consulted for type = manual; '
  'rule-driven types compute their members in vw_collection_members.';

-- The reverse lookup — given an offer, which collection badges it — runs on
-- every card in the PLP, so it gets its own index.
create index if not exists collection_offers_offer_id_idx
  on public.collection_offers (offer_id);

alter table public.collection_offers enable row level security;

revoke insert, update, delete on table public.collection_offers from anon, authenticated;
grant select on table public.collection_offers to anon, authenticated;
grant all on table public.collection_offers to service_role;

drop policy if exists collection_offers_public_read on public.collection_offers;
create policy collection_offers_public_read
  on public.collection_offers for select
  using (
    exists (
      select 1
      from public.collections col
      where col.id = collection_offers.collection_id
        and col.is_active
        and (col.starts_at is null or col.starts_at <= now())
        and (col.ends_at   is null or col.ends_at   >= now())
    )
    and exists (
      select 1
      from public.offers o
        join public.product_variants pv on pv.id = o.variant_id
        join public.products p          on p.id  = pv.product_id
        left join public.brands b       on b.id  = p.brand_id
      where o.id = collection_offers.offer_id
        and o.status = 'active'::public.offer_status
        and (o.quantity > 0 or o.offer_type <> 'standard'::public.offer_type)
        and pv.is_active = true
        and p.is_active  = true
        and (p.brand_id is null or (b.id is not null and b.is_active))
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- The badge: a closed enum the client styles, plus open text it prints
-- ─────────────────────────────────────────────────────────────────────────────
-- The rule this follows, which also decided the CTA split: the database owns
-- facts and open-ended content, the client owns the mapping from CLOSED ENUMS to
-- appearance, and neither crosses. So `badge_kind` is a handful of visual roles
-- the client maps to tints, and `badge_text` is words it prints verbatim.
--
-- Adding a "Back to School" collection therefore costs no client code: it picks
-- an existing kind and supplies its own text. `badge_kind` must NEVER grow one
-- value per collection — at that point it is the slug and the seam is gone.

do $$ begin
  create type public.collection_badge_kind as enum ('hot', 'new', 'sale');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.promo_kind as enum ('collection', 'promise', 'deal');
exception when duplicate_object then null;
end $$;

alter table public.collections
  add column if not exists badge_kind public.collection_badge_kind,
  add column if not exists promo_kind public.promo_kind,
  add column if not exists promo      jsonb;

comment on column public.collections.promo is
  'Optional promo-card payload: title, cta_label, cta_href, and optional eyebrow, '
  'image_url, image_alt. Content only — nothing in SQL reads inside it, which is '
  'what separates it from the auto_rules mistake. Rendered as TEXT, never HTML.';

-- A payload nothing branches on is safe in jsonb; it is NOT safe unvalidated,
-- because supazod types jsonb as `Json` and a mistyped key would render a blank
-- card with no error anywhere. The required keys are enforced here so the
-- failure lands at write time, on the author, instead of at read time, silently.
alter table public.collections
  drop constraint if exists collections_promo_shape;
alter table public.collections
  add constraint collections_promo_shape check (
    promo is null
    or (promo ? 'title' and promo ? 'cta_label' and promo ? 'cta_href')
  );

-- A promo without a kind cannot be styled; a kind without a promo styles nothing.
alter table public.collections
  drop constraint if exists collections_promo_kind_paired;
alter table public.collections
  add constraint collections_promo_kind_paired check (
    (promo is null) = (promo_kind is null)
  );

-- The matching `badge_kind`/`badge_text` constraint cannot be added here: the
-- existing rows carry `badge_text` ('SALE', 'NEW') with no kind yet, so it would
-- fail on data this migration is about to fix. It goes in at the end.

-- ─────────────────────────────────────────────────────────────────────────────
-- Clear the view layer first
-- ─────────────────────────────────────────────────────────────────────────────
-- These have to go before the column work below, not after: Postgres refuses to
-- alter the type of a column a view's rule depends on, and all three read
-- `collections.type`. They are rebuilt in the next migration, which is also where
-- the PLP is regrouped — so the view layer is rewritten once rather than twice.

drop view if exists public.vw_homepage_collections;
drop view if exists public.vw_storefront_collections;
drop view if exists public.vw_collection_seo_jsonld;

-- ─────────────────────────────────────────────────────────────────────────────
-- `type` becomes one value per rule
-- ─────────────────────────────────────────────────────────────────────────────
-- `automatic` mapped to two different intents depending on the row, so this
-- cannot be a label rename. Unknown rows land on `manual`, which is the safe
-- default: manual means "no rule", so a mis-mapped collection renders EMPTY
-- rather than renders wrong.
--
-- `flash_sale` is gone as a type. A flash sale is not a membership rule — it is a
-- curated set with an end date, so it is `manual` plus `ends_at`.

create type public.collection_type_v2 as enum (
  'manual',
  'newest',
  'most_wishlisted',
  -- `market_savings` is what stops `msrp` from being a dead column. It cannot be
  -- the card's struck compare-at — it exceeds price on 49 of 88 active offers, so
  -- striking it would invent a discount on more than half the catalogue, and for
  -- a used device "what the manufacturer suggests" is not a price Pedie ever
  -- charged. As a COLLECTION it is honest, because the rail's own title supplies
  -- the framing the number needs: this is cheaper than the market, not marked
  -- down from our own past price.
  'market_savings'
);

alter table public.collections
  alter column type drop default,
  alter column type type public.collection_type_v2
    using (
      case
        when slug = 'new-arrivals'       then 'newest'
        when slug = 'customer-favorites' then 'most_wishlisted'
        else 'manual'
      end
    )::public.collection_type_v2;

drop type public.collection_type;
alter type public.collection_type_v2 rename to collection_type;

alter table public.collections
  alter column type set default 'manual'::public.collection_type;

-- ─────────────────────────────────────────────────────────────────────────────
-- Drop the two columns that could disagree with reality
-- ─────────────────────────────────────────────────────────────────────────────
-- `show_timer` was true on Hot Deals while both `starts_at` and `ends_at` were
-- null, i.e. a timer with nothing to count to. A stored boolean that can
-- contradict the dates beside it is the same defect as `in_stock` being
-- unconditionally true — so the timer is derived from `ends_at` and nothing else.

alter table public.collections
  drop column if exists auto_rules,
  drop column if exists show_timer;

-- CARRY THE MEMBERSHIP FORWARD BEFORE DROPPING THE TABLE THAT HOLDS IT.
--
-- The first version of this migration dropped `collection_items` outright. On
-- eph that was harmless — the table held zero rows, which is how every
-- collection ended up riding the broken automatic branch in the first place —
-- but "harmless on the database I happened to look at" is not the same as
-- correct. Any environment with curated collections would have lost them
-- silently, and the drop is irreversible.
--
-- Membership was keyed by PRODUCT and is now keyed by OFFER, so each row fans
-- out to that product's listable offers. This is the same product-to-offer
-- expansion the admin area will perform when someone curates by product; doing
-- it at write time is what keeps stored membership literal.
insert into public.collection_offers (collection_id, offer_id, position)
select
  ci.collection_id,
  o.id,
  ci.display_order
from public.collection_items ci
  join public.product_variants pv on pv.product_id = ci.product_id
  join public.offers o            on o.variant_id  = pv.id
where o.status = 'active'::public.offer_status
  and (o.quantity > 0 or o.offer_type <> 'standard'::public.offer_type)
on conflict (collection_id, offer_id) do nothing;

drop table if exists public.collection_items;

-- ─────────────────────────────────────────────────────────────────────────────
-- The three collections, made honest
-- ─────────────────────────────────────────────────────────────────────────────

-- Hot Deals: curated and badged as a sale. Keep ends_at null by default so
-- the collection does not silently expire 7 days after migration; merchandisers
-- set starts_at/ends_at explicitly when running a timed flash sale.
update public.collections
set badge_kind = 'sale',
    badge_text = 'flash sale',
    ends_at    = null,
    max_items  = 12
where slug = 'hot-deals';

-- ITS MEMBERS HAVE TO BE MATERIALISED HERE, not "seeded separately".
--
-- Hot Deals was `flash_sale` with `auto_rules {"has_discount": true}`, so its
-- membership was COMPUTED at read time. Turning it manual without writing those
-- members down leaves the rail, the /shop/collection/hot-deals page and its E2E
-- rendering nothing — and the proof in a later migration would have passed
-- vacuously, comparing an empty page against an empty rail.
--
-- The set is the offers that are ACTUALLY discounted, which is NOT what the old
-- rule found. That rule keyed off `discount_badge`, built from the campaign
-- table, whose single active row sits on an offer whose list_price equals its
-- price — so the old Hot Deals contained the one offer that was not discounted
-- and excluded the three that were. This uses the price pair directly, which is
-- also what renders the strike-through, so the badge and the price agree.
--
-- THIS IS A DERIVATION, NOT A SEED, and the difference is why it is safe to let
-- it reach prod. It contains no literal ids, prices or product names: it selects
-- whatever the TARGET database already says is discounted. On eph it reproduces
-- eph's eight; on prod it will find prod's own markdowns and nothing else. No
-- test data crosses over, which is the risk a `seed.sql` in the migration chain
-- would carry.
--
-- One consequence to accept, because it IS a merchandising change on prod: the
-- old rule selected on `discount_badge`, computed from the campaign table, and
-- this selects on the price pair. Those are different sets. The campaign table
-- is the known imposter — its single active row sits on an offer whose
-- list_price equals its price — so the price pair is the truthful definition and
-- the one the strike-through already renders. Prod's Hot Deals will therefore be
-- recomputed from actual markdowns rather than inherited from campaign rows.
--
-- `price` here, not `sale_price`: the rename lands in a later migration.
insert into public.collection_offers (collection_id, offer_id, position)
select
  c.id,
  o.id,
  row_number() over (order by (o.list_price - o.price) desc, o.id)
from public.collections c
  cross join public.offers o
where c.slug = 'hot-deals'
  and o.status = 'active'::public.offer_status
  and o.list_price > o.price
  and (o.quantity > 0 or o.offer_type <> 'standard'::public.offer_type)
on conflict (collection_id, offer_id) do nothing;

-- New Arrivals: ordered by offer recency, which it never was.
update public.collections
set badge_kind = 'new',
    badge_text = 'new'
where slug = 'new-arrivals';

-- Customer Favorites: deactivated, not quietly repaired. It is defined as
-- most-wishlisted and wishlists do not exist yet, so it has no data source. A
-- rail that silently means "the cheapest five" is worse than an absent rail.
update public.collections
set is_active  = false,
    badge_kind = null,
    badge_text = null
where slug = 'customer-favorites';

-- Save with Pedie: self-managing, like New Arrivals, and the reason `msrp` earns
-- its keep. No badge — being cheaper than the market is a claim the rail's title
-- makes once, and repeating it on every card would be the chrome the card spec
-- rejects. Offers here still show their condition grade, which is the fallback.
insert into public.collections (title, slug, description, type, placement, display_order, max_items, is_active)
values (
  'Save with Pedie',
  'save-with-pedie',
  'Priced below the market — what you keep by buying here.',
  'market_savings'::public.collection_type,
  'homepage',
  4,
  12,
  true
)
on conflict (slug) do nothing;

-- Deferred to here because the rows above had to be corrected first: every
-- collection arrived carrying `badge_text` ('SALE', 'NEW') with no `badge_kind`,
-- so adding this alongside the column would have failed on the very data the
-- migration exists to fix. A badge is both halves or neither — a kind with no
-- words renders an empty pill, and words with no kind have no tint to wear.
update public.collections
set badge_text = null
where badge_kind is null and badge_text is not null;

alter table public.collections
  drop constraint if exists collections_badge_paired;
alter table public.collections
  add constraint collections_badge_paired check (
    (badge_kind is null) = (badge_text is null)
  );
