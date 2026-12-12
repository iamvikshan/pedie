-- Regroups the PLP from one row per PRODUCT to one row per (product, offer_type),
-- and gives collection membership a single definition.
--
-- The old view folded every offer type into one row: `iPhone 15 Pro` showed one
-- price drawn from min(price) across standard, preorder, affiliate and offsite
-- together. That card cannot answer the only question it is asked — what happens
-- if I press the button — because the answer differs per type: a bag, a deposit,
-- a trip to the retailer, a WhatsApp thread.
--
-- LAYERING, and why there are three views instead of one:
--
--   vw_plp_base          one row per eligible OFFER. Facts only.
--   vw_collection_members (collection_id, offer_id, position). Membership only.
--   vw_storefront_plp    one row per (product, offer_type). The card.
--
-- The card needs its collection badge, so it needs membership; the `newest` rule
-- needs the eligible-offer set, so it needs the base. Reading membership straight
-- from the card view would be circular, and the base layer is what breaks the
-- cycle. It also means membership has ONE definition — before this it had two,
-- `vw_homepage_collections` and `collection_product_ids()`, carrying the same
-- broken OR chain in both places.

-- `create or replace view` can only add trailing columns — it refuses to rename
-- or reorder existing ones, and this rewrite drops five columns and renames
-- others, so the old view has to go first. Its only view-level dependent
-- (`vw_collection_seo_jsonld`) was dropped in the previous migration and is
-- rebuilt at the bottom of this one. The functions that read it — get_pdp_data,
-- get_filtered_products, get_facet_counts — hold text bodies re-parsed on call,
-- so they do not block the drop; they are checked after this migration lands.
-- Consumers first, since they are rebuilt at the bottom of this file. Dropping
-- them explicitly rather than with CASCADE keeps the blast radius written down:
-- CASCADE would also silently take anything added here later.
drop view if exists public.vw_homepage_collections;
drop view if exists public.vw_collection_seo_jsonld;
drop view if exists public.vw_storefront_collections;
drop view if exists public.vw_storefront_plp;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. The eligible offer set
-- ─────────────────────────────────────────────────────────────────────────────

create or replace view public.vw_plp_base as
select
  p.id    as product_id,
  p.name  as product_name,
  p.slug  as product_slug,
  b.name  as brand_name,
  b.slug  as brand_slug,
  c.name  as category_name,
  c.slug  as category_slug,
  o.id    as offer_id,
  o.sku,
  o.offer_type,
  o.condition as condition_grade,
  o.price,
  o.list_price,
  o.msrp,
  o.quantity,
  o.source,
  o.source_url,
  o.created_at as offer_created_at,
  pv.storage,
  pv.color,
  -- Offer → variant → product, then the generic. The old view started at the
  -- variant and never looked at the offer's own images; every offer in eph
  -- currently has none, so this waterfall changes nothing today and stops being
  -- wrong the moment one does.
  asset_url(coalesce(
    nullif(o.images[1],  ''::text),
    nullif(pv.images[1], ''::text),
    nullif(p.image,      ''::text),
    'products/generic/default.webp'::text
  )) as image_url
from public.products p
  join public.product_variants pv on pv.product_id = p.id
  join public.offers o            on o.variant_id  = pv.id
  left join public.brands b       on b.id = p.brand_id
  left join public.product_categories pc on pc.product_id = p.id and pc.is_primary = true
  left join public.categories c   on c.id = pc.category_id
where p.is_active
  and pv.is_active
  and (p.brand_id is null or (b.id is not null and b.is_active))
  and o.status = 'active'::public.offer_status
  -- THE STOCK FIX. The old view required `o.quantity > 0` for every type, which
  -- hid two entire products (Galaxy A17 4G and 5G, 11 offers between them) and
  -- made a preorder-only product visible only by luck. Stock is meaningless for
  -- a preorder, an affiliate listing or a WhatsApp order — only a standard offer
  -- is a unit on a shelf, and a sold-out one belongs to somebody else. This is
  -- the same rule the sibling functions already use.
  and (o.quantity > 0 or o.offer_type <> 'standard'::public.offer_type);

comment on view public.vw_plp_base is
  'One row per storefront-eligible offer. The shared base for the card view and '
  'for collection membership; exists to keep those two from depending on each other.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Membership, defined once
-- ─────────────────────────────────────────────────────────────────────────────

create or replace view public.vw_collection_members as
-- Manual: literal rows, authored.
select
  co.collection_id,
  co.offer_id,
  co.position
from public.collection_offers co
  join public.collections col on col.id = co.collection_id
where col.type = 'manual'::public.collection_type

union all

-- Newest: offer recency, ONE OFFER PER PRODUCT.
--
-- The per-product cap is not decoration. Ranking raw offer recency was tried
-- first, on the reasoning that a fresh offer on an old product genuinely is new
-- inventory — true, but it produced a rail of EIGHT cards for the same iPhone 15
-- Pro, because a reseller intakes stock in batches and a batch shares a
-- timestamp. That is not a merchandising rail, it is a variant list.
--
-- Deduplicating does reintroduce "which offer represents this product", but here
-- the answer falls out of the rule itself — the newest one — so it needs no price
-- comparison and no second opinion.
select
  col.id,
  x.offer_id,
  x.rn::integer
from public.collections col
  join lateral (
    select
      newest_per_product.offer_id,
      row_number() over (order by newest_per_product.offer_created_at desc,
                                  newest_per_product.offer_id) as rn
    from (
      select distinct on (base.product_id)
        base.offer_id,
        base.offer_created_at
      from public.vw_plp_base base
      order by base.product_id, base.offer_created_at desc, base.offer_id
    ) newest_per_product
    order by newest_per_product.offer_created_at desc, newest_per_product.offer_id
    limit coalesce(col.max_items, 12)
  ) x on true
where col.type = 'newest'::public.collection_type

union all

-- Market savings: priced below MSRP, biggest saving first. This is the only place
-- `msrp` is allowed to mean anything, and it works here for a reason the card
-- could not offer it — the rail's title says "below the market", so the number is
-- framed as a comparison against the manufacturer rather than against a Pedie
-- price that never existed.
select
  col.id,
  x.offer_id,
  x.rn::integer
-- One offer per product here too, for the same reason, keeping each product's
-- BIGGEST saving. Without it the rail filled with twelve near-identical cards of
-- one handset.
from public.collections col
  join lateral (
    select
      best_per_product.offer_id,
      row_number() over (order by best_per_product.saving desc,
                                  best_per_product.offer_id) as rn
    from (
      select distinct on (base.product_id)
        base.offer_id,
        (base.msrp - base.price) as saving
      from public.vw_plp_base base
      where base.msrp is not null
        and base.msrp > base.price
        -- Below one percent there is no saving worth a rail slot, and rounding
        -- would print "0%".
        and round((base.msrp - base.price) / base.msrp * 100) >= 1
      order by base.product_id, (base.msrp - base.price) desc, base.offer_id
    ) best_per_product
    order by best_per_product.saving desc, best_per_product.offer_id
    limit coalesce(col.max_items, 12)
  ) x on true
where col.type = 'market_savings'::public.collection_type;

-- `most_wishlisted` has NO branch on purpose. Wishlists do not exist yet, so a
-- collection of that type contributes no rows and its rail renders empty rather
-- than falling back to a rule that would quietly mean something else. The one
-- such collection is deactivated; the branch lands with the wishlist.

comment on view public.vw_collection_members is
  'The single definition of collection membership, offer-level. Manual collections '
  'read collection_offers; rule-driven types get one branch each. most_wishlisted '
  'is intentionally absent until wishlists exist.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. The card, for ANY offer
-- ─────────────────────────────────────────────────────────────────────────────
-- One row per offer, carrying everything a card renders. Two surfaces project
-- out of it and they need DIFFERENT rows, which is why this layer exists
-- separately from the grid:
--
--   the PLP grid  one card per (product, offer_type) — the cheapest, so a
--                 product does not appear four times at four prices
--   a rail        whatever offers the collection actually holds
--
-- Collapsing these was a real bug, caught in verification: membership is chosen
-- over every eligible offer, so when the rails joined a representatives-only
-- view, every collected offer that was not its group's cheapest silently
-- vanished. New Arrivals came back EMPTY and Save with Pedie showed 2 of 49.
--
-- It also matters editorially. Hand-picking the 256GB excellent unit for a flash
-- sale should put THAT offer in the rail, not quietly swap it for the cheapest
-- standard offer of the same product.

create or replace view public.vw_offer_cards as
with grouped as (
  select
    base.*,
    -- Which offer REPRESENTS a (product, offer_type) in the grid: the cheapest.
    -- Every field on the card is that one offer's own fact — its grade, its
    -- variant, its price — and `offer_id` is a real offer the express Add can
    -- add. `offer_id` breaks price ties so the choice is stable across queries.
    row_number() over (partition by base.product_id, base.offer_type
                       order by base.price, base.offer_id) as rn,
    count(*)        over (partition by base.product_id, base.offer_type) as offer_count,
    min(base.price) over (partition by base.product_id, base.offer_type) as price_min,
    max(base.price) over (partition by base.product_id, base.offer_type) as price_max
  from public.vw_plp_base base
)
select
  g.product_id,
  g.product_name,
  g.product_slug,
  g.brand_name,
  g.brand_slug,
  g.category_name,
  g.category_slug,

  -- What the client maps to a button variant, icon and label. The DB says WHICH
  -- type; the client owns the mapping, so one add-to-bag handler serves the PDP
  -- buy box and every card.
  g.offer_type,
  g.offer_id,
  g.sku,
  g.condition_grade,
  g.storage,
  g.color,
  g.image_url,

  g.price,
  -- COMPARE-AT IS `list_price`, AND ONLY WHEN IT IS ACTUALLY HIGHER.
  --
  -- `msrp` was the tempting alternative and is wrong: it exceeds price on 49 of
  -- 88 active offers, so striking it would invent a discount on more than half
  -- the catalogue. MSRP is what a manufacturer suggests, not what Pedie used to
  -- charge, and for a used device it is not a comparison at all.
  case when g.list_price > g.price then g.list_price end as compare_at,
  -- Derived from the SAME pair as the strike, so the pill and the struck price
  -- can never disagree. They did before: the old `discount_badge` read the
  -- `discounts` campaign table, where the single active row sits on a preorder
  -- whose list_price equals its price — a "10% OFF" badge on an undiscounted
  -- card — while the three offers with a real markdown had no row and so showed
  -- nothing. The badge was exactly inverted from the prices beside it.
  case when g.list_price > g.price
       then round((g.list_price - g.price) / g.list_price * 100)::integer
  end as discount_pct,

  -- Market saving, kept STRICTLY separate from the discount above. It is not a
  -- markdown and must never be struck through as though it were a former Pedie
  -- price; it exists so the Save with Pedie rail can say what it saves, and so a
  -- card in that rail can show the figure if it earns the room.
  g.msrp,
  -- NULL rather than 0 below one percent. `msrp > price` alone was not enough:
  -- one offer sat a few shillings under MSRP and rendered a "0%" saving, which is
  -- a claim of nothing dressed as a claim of something.
  nullif(
    case when g.msrp is not null and g.msrp > g.price
         then round((g.msrp - g.price) / g.msrp * 100)::integer
         else 0
    end, 0
  ) as market_saving_pct,

  g.quantity,
  g.source,
  g.source_url,
  g.offer_created_at,

  -- Group facts: how many offers of this type sit behind the card.
  g.offer_count,
  g.price_min,
  g.price_max,

  -- True for the one offer that stands for its (product, offer_type) in the
  -- grid. Rails ignore this and take whatever the collection holds.
  (g.rn = 1) as is_representative,

  -- The badge. Collection first, condition grade as the fallback — and the
  -- fallback is the CLIENT's, because `condition_grade` is already up there. The
  -- DB only says whether a collection claimed this offer.
  cb.badge_kind,
  cb.badge_label
  -- NO RATING COLUMNS. The card spec gives the card a rating slot, but `reviews`
  -- holds zero rows, is keyed per product rather than per offer, and has no link
  -- to an order item — so "verified purchase" could not be structural and every
  -- card would render the unrated state anyway. Wiring the card to it would be
  -- building on a foundation already scheduled for removal. The slot stays empty
  -- until reviews are respecified in openwiki/architecture/account-area.md.
from grouped g
  left join lateral (
    select
      col.badge_kind,
      -- `-10% flash sale` is a COMPOSITION of the collection's words and this
      -- offer's discount, which is why `badge_text` alone could never render it.
      -- Composing here is fine: a label is content, and content is the DB's.
      case
        when col.badge_kind = 'sale'::public.collection_badge_kind
             and g.list_price > g.price
        then '-' || round((g.list_price - g.price) / g.list_price * 100)::integer
             || '% ' || col.badge_text
        else col.badge_text
      end as badge_label
    from public.vw_collection_members m
      join public.collections col on col.id = m.collection_id
    where m.offer_id = g.offer_id
      and col.is_active
      and col.badge_kind is not null
      and (col.starts_at is null or col.starts_at <= now())
      and (col.ends_at   is null or col.ends_at   >= now())
    -- An offer can be in several collections and wears one badge. `display_order`
    -- decides, so precedence is authored data rather than a rule in SQL.
    order by col.display_order, col.id
    limit 1
  ) cb on true;

comment on view public.vw_offer_cards is
  'One row per eligible offer, with everything a card renders. The grid filters '
  'this to is_representative; collection rails join it on their own membership.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3b. The grid
-- ─────────────────────────────────────────────────────────────────────────────

create or replace view public.vw_storefront_plp as
select *
from public.vw_offer_cards
where is_representative;

comment on view public.vw_storefront_plp is
  'One card per (product_id, offer_type), represented by that group''s cheapest '
  'offer. Every column is that offer''s own fact.';

-- Columns deliberately GONE, each of which was a small untruth:
--   representative_price  duplicated price_min exactly, zero rows differing
--   in_stock              unconditionally true; the WHERE already guaranteed it
--   product_images        an ARRAY[] that always held exactly one URL
--   conditions[]          a per-product list sorted alphabetically rather than by
--                         the quality ladder — meaningless now that a card is one
--                         offer with one grade
--   discount_badge        a string built from the campaign table, inverted from
--                         the prices it sat beside

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Consumers, rebuilt on the new layering
-- ─────────────────────────────────────────────────────────────────────────────

-- Now one line of SQL over the single membership view, instead of a second copy
-- of the OR chain.
create or replace function public.collection_product_ids(p_collection_slug text)
returns setof uuid
language sql
stable
set search_path to 'public'
as $function$
    SELECT DISTINCT base.product_id
    FROM public.vw_collection_members m
      JOIN public.collections col ON col.id = m.collection_id
      JOIN public.vw_plp_base base ON base.offer_id = m.offer_id
    WHERE col.slug = p_collection_slug
      AND col.is_active
      AND (col.starts_at IS NULL OR col.starts_at <= now())
      AND (col.ends_at   IS NULL OR col.ends_at   >= now());
$function$;

create or replace view public.vw_storefront_collections as
select
  id,
  slug,
  title,
  description,
  type,
  placement,
  display_order,
  max_items,
  starts_at,
  ends_at,
  -- Derived, so it cannot contradict the date beside it.
  (ends_at is not null and ends_at > now()) as has_timer,
  badge_kind,
  badge_text,
  promo_kind,
  promo,
  is_active,
  created_at,
  updated_at
from public.collections
where is_active
  and (starts_at is null or starts_at <= now())
  and (ends_at   is null or ends_at   >= now());

-- The rail contract. Every prop the CollectionRail shell takes comes from here,
-- which is what makes a new collection a ROW rather than a release.
create or replace view public.vw_homepage_collections as
select
  col.id            as collection_id,
  col.slug,
  col.title,
  col.description   as subtitle,
  col.display_order,
  col.badge_kind,
  col.badge_text,
  col.ends_at,
  (col.ends_at is not null and col.ends_at > now()) as has_timer,
  col.promo_kind,
  col.promo,
  -- Counts travel as NUMBERS. "6 of 24 shown" is a sentence, and a sentence is
  -- grammar the client owns — not least because it has to survive translation.
  coalesce(m.shown_count, 0) as shown_count,
  coalesce(m.total_count, 0) as total_count,
  -- `to_jsonb(plp)` rather than a hand-built object: the old view restated every
  -- PLP column inside a jsonb_build_object, so the card had TWO definitions and
  -- changing the view silently left this one emitting the old shape. Now the card
  -- shape follows vw_offer_cards by construction.
  coalesce(m.items, '[]'::jsonb) as items
from public.collections col
  left join lateral (
    select
      count(*)::integer as total_count,
      count(*) filter (where ranked.rn <= coalesce(col.max_items, 12))::integer as shown_count,
      jsonb_agg(to_jsonb(ranked) - 'rn' - 'is_representative' order by ranked.rn)
        filter (where ranked.rn <= coalesce(col.max_items, 12)) as items
    from (
      select
        card.*,
        row_number() over (order by mem.position, card.price, card.offer_id) as rn
      from public.vw_collection_members mem
        -- vw_offer_cards, NOT vw_storefront_plp: a rail shows the offers the
        -- collection actually holds, and the grid view would silently drop every
        -- one that is not its group's cheapest.
        join public.vw_offer_cards card on card.offer_id = mem.offer_id
      where mem.collection_id = col.id
    ) ranked
  ) m on true
where col.is_active
  and (col.starts_at is null or col.starts_at <= now())
  and (col.ends_at   is null or col.ends_at   >= now());

-- Product-level for SEO, which is correct: a CollectionPage lists products, and
-- several offer cards of one product are one entry in that list. `DISTINCT` on
-- the slug is what keeps it that way now that the PLP is per offer type.
create or replace view public.vw_collection_seo_jsonld as
select
  col.id   as collection_id,
  col.slug as collection_slug,
  jsonb_build_object(
    '@context', 'https://schema.org',
    '@type', 'CollectionPage',
    'name', col.title,
    'description', coalesce(col.description, ''::text),
    'url', 'https://pedie.tech/shop/collection/'::text || col.slug,
    'breadcrumb', jsonb_build_object(
      '@type', 'BreadcrumbList',
      'itemListElement', jsonb_build_array(
        jsonb_build_object('@type', 'ListItem', 'position', 1, 'name', 'Home', 'item', 'https://pedie.tech'),
        jsonb_build_object('@type', 'ListItem', 'position', 2, 'name', 'Shop', 'item', 'https://pedie.tech/shop'),
        jsonb_build_object('@type', 'ListItem', 'position', 3, 'name', col.title,
                           'item', 'https://pedie.tech/shop/collection/'::text || col.slug)
      )
    ),
    'mainEntity', jsonb_build_object(
      '@type', 'ItemList',
      'numberOfItems', coalesce(members.n, 0),
      'itemListElement', coalesce(members.items, '[]'::jsonb)
    )
  ) as jsonld
from public.collections col
  left join lateral (
    select
      count(*)::integer as n,
      jsonb_agg(jsonb_build_object(
        '@type', 'ListItem',
        'position', ranked.pos,
        'url', 'https://pedie.tech/products/'::text || ranked.slug,
        'name', ranked.name
      ) order by ranked.pos) as items
    from (
      select distinct on (base.product_slug)
        base.product_slug as slug,
        base.product_name as name,
        row_number() over (order by base.product_name, base.product_slug) as pos
      from public.vw_plp_base base
      where base.product_id in (select public.collection_product_ids(col.slug))
      order by base.product_slug, base.product_name
    ) ranked
  ) members on true
where col.is_active
  and (col.starts_at is null or col.starts_at <= now())
  and (col.ends_at   is null or col.ends_at   >= now());
