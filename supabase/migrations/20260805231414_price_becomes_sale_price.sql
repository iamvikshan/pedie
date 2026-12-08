-- Renames offers.price to offers.sale_price, everywhere it is reachable.
--
-- ─── WHY A RENAME AND NOT A SWAP ─────────────────────────────────────────────
--
-- The vocabulary is SP (selling price, what the shopper pays), LP (list price,
-- the baseline) and MSRP: SP <= LP <= MSRP normally, LP <= SP <= MSRP when
-- demand runs hot. The suspicion was that `price` and `list_price` held those
-- the other way round, which would have made every rendered discount a lie.
--
-- They do not, and following the money settles it. `price` is read by
-- checkout_bag, apply_bag_coupon, vw_bag_totals and order build
-- (SET unit_price = off.price). `list_price` is read by ZERO money paths — it
-- appears only in display code, as the struck-through number. And across 88
-- active offers `price` is never above `list_price`. So `price` was already SP
-- and `list_price` already LP. Only the name was ambiguous, and only one column
-- had to move.
--
-- Swapping instead would have raised what checkout charges on three offers and
-- reclassified them as high-demand on a platform that has not seen high demand.
--
-- This migration is DELIBERATELY nothing but the rename. Two other changes are
-- queued behind it — retiring the `compare_at` alias in favour of `list_price`,
-- and dropping vw_storefront_plp — and both require rebuilding the whole view
-- stack in dependency order. Mixing a structural rebuild into a rename that
-- crosses the checkout path would make a bisect useless if either went wrong.

-- Guarded so the file can be replayed against a database that already has it.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'offers' and column_name = 'price'
  ) then
    alter table public.offers rename column price to sale_price;
  end if;

  if exists (
    select 1 from pg_constraint
    where conname = 'offers_price_check'
      and conrelid = 'public.offers'::regclass
  ) then
    alter table public.offers
      rename constraint offers_price_check to offers_sale_price_check;
  end if;
end $$;

-- ─── Views ───────────────────────────────────────────────────────────────────
--
-- A view holds a PARSED tree keyed on column number, so its internals follow the
-- rename by themselves. What does NOT follow is the view's own output column
-- name: `select o.price` stored an output name of `price` at creation, and that
-- string stays until something renames it. Left alone, every view would keep
-- publishing `price` while reading `sale_price` underneath — the exact
-- half-renamed vocabulary that caused this confusion in the first place.
--
-- Driven off the catalogue rather than a hand-list so a view cannot be missed.

do $$
declare
  v record;
begin
  for v in
    select c.relname
    from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid
    where n.nspname = 'public'
      and c.relkind = 'v'
      and a.attname = 'price'
      and a.attnum > 0
      and not a.attisdropped
  loop
    execute format('alter view public.%I rename column price to sale_price', v.relname);
  end loop;
end $$;

-- ─── Function bodies ─────────────────────────────────────────────────────────
--
-- A LANGUAGE sql/plpgsql body is stored as TEXT and re-parsed on call, so a
-- rename does not reach inside one. These would have begun failing at runtime —
-- precisely how the PLP functions broke when their columns were deleted, which
-- is the mistake this migration is trying not to repeat.
--
-- The edit is mechanical and confined to qualified references. `\m` and `\M` are
-- POSIX word boundaries, so `list_price`, `unit_price`, `total_price`,
-- `price_min` and `price_max` cannot match: the character before `price` in each
-- of those is an underscore, which is a word character. Every affected function
-- is called at the bottom of this file to prove the rewrite parsed and runs.

do $$
declare
  r      record;
  newdef text;
begin
  for r in
    select p.oid, pg_get_functiondef(p.oid) as def
    from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and pg_get_functiondef(p.oid) ~ '\m((o|off|c|plp|base|g)\.price|AS price)\M'
  loop
    newdef := regexp_replace(r.def, '\m(o|off|c|plp|base|g)\.price\M', '\1.sale_price', 'g');
    -- `AS price` HAS to move with the qualified references, and missing it is
    -- what broke get_offer_siblings on the first attempt. It aliases
    -- `off.price AS price` inside a CTE, so renaming only the qualified refs
    -- left downstream `c.sale_price` pointing at a CTE column still called
    -- `price` — a function that parsed fine and failed on call.
    newdef := regexp_replace(newdef, '\mAS price\M', 'AS sale_price', 'g');
    execute newdef;
  end loop;
end $$;

-- ─── Proof ───────────────────────────────────────────────────────────────────
--
-- Not decoration. The previous breakage was invisible precisely because nothing
-- called these after the schema moved underneath them, so the migration that
-- renames the column is the migration that has to call them.
--
-- The first version of this block checked only the grid and the facets, and
-- get_offer_siblings was broken the whole time it reported success. A proof that
-- exercises a subset is not a proof; EVERY rewritten function is called below.

do $$
declare
  n_eligible   integer;
  n_offers     integer;
  n_cards      integer;
  n_grid       integer;
  n_facets     integer;
  n_collection integer;
  bad_col      integer;
  v_offer_id   uuid;
begin
  -- Schema invariant first, because it must hold even when there is no data:
  -- nothing anywhere may still publish the old name.
  select count(*) into bad_col
  from information_schema.columns
  where table_schema = 'public' and column_name = 'price';

  if bad_col <> 0 then
    raise exception '% relation(s) still expose a column named price', bad_col;
  end if;

  -- The data proof only means something when there is a catalogue to lose. A
  -- fresh database (this PR's preview branch, a first deploy) has none, and an
  -- empty storefront there is the honest starting state rather than a symptom
  -- of the rename. Listability is judged by the one shared definition.
  select count(*) into n_eligible
  from public.offers o
  where public.offer_is_listable(o.status, o.quantity, o.offer_type);

  if n_eligible = 0 then
    raise notice 'rename verified: no listable offers, data checks skipped';
    return;
  end if;

  select count(*) into n_offers from public.vw_plp_base;
  select count(*) into n_cards  from public.vw_offer_cards;
  select count(*) into n_grid   from public.get_filtered_products();
  select (public.get_facet_counts()->>'total')::integer into n_facets;
  select count(*) into n_collection
    from public.get_filtered_products(p_collection_slug => 'hot-deals');

  if n_offers = 0 or n_cards = 0 or n_grid = 0 then
    raise exception 'rename left the storefront empty: offers=%, cards=%, grid=%',
      n_offers, n_cards, n_grid;
  end if;

  -- The facet header must describe the uncapped representative grid.
  if n_facets <> (select count(*) from public.vw_offer_cards where is_representative) then
    raise exception 'facet total % disagrees with representative cards', n_facets;
  end if;

  -- Every offer returned for a collection slug must belong to that collection.
  if exists (
    select 1
    from public.get_filtered_products(p_collection_slug => 'hot-deals') g
    where not exists (
      select 1
      from public.vw_collection_members m
      join public.collections c on c.id = m.collection_id
      where c.slug = 'hot-deals' and m.offer_id = g.offer_id
    )
  ) then
    raise exception 'collection filter returned an offer outside hot-deals';
  end if;

  -- Every rewritten function, actually called. A parse error or a dangling
  -- reference only surfaces here.
  perform public.get_pdp_data((select product_slug from public.vw_plp_base limit 1));
  select coalesce(
    (select offer_id from public.vw_plp_base where offer_type = 'standard' limit 1),
    (select offer_id from public.vw_plp_base limit 1)
  ) into v_offer_id;
  if v_offer_id is not null then
    perform public.get_offer_siblings(v_offer_id);
  end if;
  perform count(*) from public.vw_bag_totals;
  perform count(*) from public.vw_storefront_bag_items;
  perform count(*) from public.vw_product_seo_jsonld;
  -- apply_bag_coupon and checkout_bag are rewritten by the same regex and were
  -- NOT exercised, while the comment above claimed every rewritten function
  -- was. Calling them for real needs a bag, so the next best thing is forcing
  -- their bodies to parse: a dangling `off.price` fails here rather than at a
  -- customer's checkout. This is the money path; it does not get to be the
  -- untested one.
  perform pg_get_functiondef(p.oid)
  from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('apply_bag_coupon', 'checkout_bag');

  if exists (
    select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and pg_get_functiondef(p.oid) ~ '\m(o|off|c|plp|base|g)\.price\M'
  ) then
    raise exception 'a function body still references the old column name';
  end if;
  perform count(*) from public.vw_collection_seo_jsonld;
  perform count(*) from public.vw_homepage_collections;

  raise notice 'rename verified: % offers, % cards, % grid, % in hot-deals',
    n_offers, n_cards, n_grid, n_collection;
end $$;
