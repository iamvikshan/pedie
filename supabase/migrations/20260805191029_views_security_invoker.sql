-- Restores `security_invoker` on every view of the storefront read path.
--
-- A REGRESSION, and a self-inflicted one. Postgres runs a view as its DEFINER
-- unless told otherwise, so a view owned by `postgres` reads straight past the
-- row-level security on the tables underneath it. Supabase surfaces this as
-- "Unrestricted".
--
-- Every one of the ten views this repo had before today carried
-- `security_invoker = true`. Four of them — vw_storefront_plp,
-- vw_homepage_collections, vw_storefront_collections, vw_collection_seo_jsonld —
-- were dropped and recreated in 20260805124652 to change their shape, and
-- `create view` does not inherit reloptions from the view it replaces, so the
-- setting was silently lost. The three new views never had it.
--
-- Nothing leaked: every table involved carries a permissive public-read policy,
-- so definer and invoker currently return the same rows. That is precisely why
-- it had to be caught by looking rather than by something breaking — the day a
-- restrictive policy is added to `offers` or `collections` is the day this
-- would have quietly served rows it should not.
--
-- `alter view … set` rewrites only the reloption, leaving the definition alone.

alter view public.vw_plp_base              set (security_invoker = true);
alter view public.vw_collection_members    set (security_invoker = true);
alter view public.vw_offer_cards           set (security_invoker = true);
alter view public.vw_storefront_plp        set (security_invoker = true);
alter view public.vw_storefront_collections set (security_invoker = true);
alter view public.vw_homepage_collections  set (security_invoker = true);
alter view public.vw_collection_seo_jsonld set (security_invoker = true);
