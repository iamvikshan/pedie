-- Finishes the sale_price rename at the payload boundary, and gives the sitemap
-- a source that matches what it means.
--
-- ─── The last of the old vocabulary ──────────────────────────────────────────
--
-- `get_pdp_data` and `get_offer_siblings` each emit a jsonb key literally named
-- `price`. The column rename could not touch those: a jsonb key is a string, not
-- a reference, and renaming an output contract without its consumers breaks them
-- on the next request. Every consumer is being rewritten in this same pass, so
-- the reason to defer has expired — and half-renamed vocabulary is exactly what
-- made the SP/LP confusion cost a whole session.
--
-- SCOPED TO THESE TWO FUNCTIONS ON PURPOSE. `'price'` also appears in
-- vw_product_seo_jsonld and vw_order_seo_jsonld, where it is the SCHEMA.ORG
-- property name on an Offer. That vocabulary is not ours to rename; changing it
-- would silently break structured data for every crawler. A catalogue-wide
-- regex would have done exactly that.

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
      and p.proname in ('get_pdp_data', 'get_offer_siblings')
  loop
    -- Only the jsonb KEY, matched with its comma so a bare word cannot be hit.
    newdef := replace(r.def, '''price'', ', '''sale_price'', ');
    execute newdef;
  end loop;
end $$;

-- ─── The sitemap needs products, not cards ───────────────────────────────────
--
-- `getAllStorefrontProductSlugs` selected the card view and got one row per
-- (product, offer_type) — 11 rows for 5 products, which would have published
-- duplicate <loc> entries. Deduplicating in the client would put a DISTINCT in
-- TypeScript, and PostgREST cannot express one anyway.
--
-- It also fixes a second bug the duplicate hid: a product whose every offer is
-- sold out was still sitemapped, pointing crawlers at a PDP with nothing to buy.
-- Galaxy A17 4G and 5G are in exactly that state today. Eligibility is judged by
-- the one shared definition, so this view cannot drift from the storefront.

create or replace view public.vw_sitemap_products
with (security_invoker = true) as
select distinct
  base.product_slug,
  base.product_id
from public.vw_plp_base base;

comment on view public.vw_sitemap_products is
  'One row per product with at least one listable offer. The sitemap''s source: '
  'a product nobody can buy does not belong in it.';

do $$
declare
  n_sitemap  integer;
  n_products integer;
  n_cards    integer;
begin
  if (select count(*) from public.vw_plp_base) = 0 then
    raise notice 'rename finished; no catalogue, data checks skipped';
    return;
  end if;

  select count(*) into n_sitemap  from public.vw_sitemap_products;
  select count(distinct product_id) into n_products from public.vw_plp_base;
  select count(*) into n_cards from public.vw_offer_cards where is_representative;

  -- One row per product, not per card. This is the duplicate-URL bug.
  if n_sitemap <> n_products then
    raise exception 'sitemap view is not one row per product: % vs %',
      n_sitemap, n_products;
  end if;
  if n_sitemap >= n_cards then
    raise exception 'sitemap (%) should be smaller than the card grid (%)',
      n_sitemap, n_cards;
  end if;

  -- The old vocabulary must be gone from these two payloads, and ONLY these two.
  if exists (
    select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('get_pdp_data', 'get_offer_siblings')
      and pg_get_functiondef(p.oid) like '%''price'', %'
  ) then
    raise exception 'a payload still emits a jsonb key named price';
  end if;

  -- And schema.org must still say `price`, because that word is theirs.
  if not exists (
    select 1 from pg_views
    where schemaname = 'public'
      and viewname = 'vw_product_seo_jsonld'
      and definition like '%''price''%'
  ) then
    raise exception 'the schema.org price property was renamed; crawlers read that name';
  end if;

  raise notice 'verified: sitemap % products, grid % cards', n_sitemap, n_cards;
end $$;

-- ─── Related products, in one query ──────────────────────────────────────────
--
-- The PDP's "related" rail is a PoC rule — same category, not this product,
-- first few — and it stays one. What changed is that a product now has up to
-- four cards, one per offer type, so the old
-- `.eq(category).neq(slug).limit(4)` could return four cards of two products.
--
-- The fix is DISTINCT ON, which PostgREST cannot express, so it belongs in SQL
-- rather than as a dedupe in TypeScript or a query per product. Returning
-- SETOF vw_offer_cards means codegen types it with no hand-written schema.
--
-- Cheapest offer of any type represents each product: with no ranking signal
-- there is nothing better available, and price at least is not arbitrary in the
-- way picking a type would be.
create or replace function public.get_related_offer_cards(
  p_category_slug  text,
  p_exclude_slug   text default null,
  p_limit          integer default 4
)
returns setof public.vw_offer_cards
language sql
stable
security invoker
set search_path to 'public'
as $function$
    SELECT *
    FROM (
      SELECT DISTINCT ON (card.product_id) card.*
      FROM public.vw_offer_cards card
      WHERE card.category_slug = p_category_slug
        AND (p_exclude_slug IS NULL OR card.product_slug <> p_exclude_slug)
      ORDER BY card.product_id, card.sale_price, card.offer_id
    ) one_per_product
    ORDER BY one_per_product.sale_price
    LIMIT LEAST(GREATEST(p_limit, 1), 24);
$function$;

grant all on function public.get_related_offer_cards(text, text, integer)
  to anon, authenticated, service_role;

do $$
declare
  n_rows     integer;
  n_products integer;
begin
  if (select count(*) from public.vw_plp_base) = 0 then return; end if;

  select count(*), count(distinct product_id)
    into n_rows, n_products
  from public.get_related_offer_cards(
    (select category_slug from public.vw_offer_cards where category_slug is not null limit 1)
  );

  -- The bug this exists to prevent: several cards of the same product.
  if n_rows <> n_products then
    raise exception 'related returned % rows for % products', n_rows, n_products;
  end if;
end $$;
