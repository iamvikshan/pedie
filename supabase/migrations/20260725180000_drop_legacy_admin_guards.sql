-- Remove the pre-admin `is_admin()` guard and everything that leaned on it. It
-- was a low-effort role check (profiles.role = 'admin') that predated the staff
-- RBAC in 20260725170000. Staff authorization now flows through public.authorize()
-- and the roster; none of this is preserved. Forward-only + idempotent.
--
-- Consumers unwound here (the complete set): the 20 `*_admin_all` /
-- store_config_admin_write policies, the two YAGNI reporting views, and the
-- profiles privileged-column trigger fn. Public catalog/commerce tables lose
-- their blanket admin-write policy by design — scoped authorize()-based policies
-- return with the catalog modules, per-permission rather than one god-policy.

-- ── 1) Drop the is_admin()-gated admin-all policies ──────────────────────────
drop policy if exists attributes_admin_all on public.attributes;
drop policy if exists brands_admin_all on public.brands;
drop policy if exists categories_admin_all on public.categories;
drop policy if exists collection_items_admin_all on public.collection_items;
drop policy if exists collections_admin_all on public.collections;
drop policy if exists color_dictionary_admin_all on public.color_dictionary;
drop policy if exists discounts_admin_all on public.discounts;
drop policy if exists offer_discounts_admin_all on public.offer_discounts;
drop policy if exists offers_admin_all on public.offers;
drop policy if exists options_admin_all on public.attribute_options;
drop policy if exists order_items_admin_all on public.order_items;
drop policy if exists orders_admin_all on public.orders;
drop policy if exists pav_admin_all on public.product_attribute_values;
drop policy if exists pc_admin_all on public.product_categories;
drop policy if exists postal_addresses_admin_all on public.postal_addresses;
drop policy if exists product_variants_admin_all on public.product_variants;
drop policy if exists products_admin_all on public.products;
drop policy if exists profiles_admin_all on public.profiles;
drop policy if exists reviews_admin_all on public.reviews;
drop policy if exists store_config_admin_write on public.store_config;

-- ── 2) Drop the YAGNI reporting views (security_invoker, is_admin-gated) ──────
drop view if exists public.vw_admin_inventory_grid;
drop view if exists public.vw_admin_products_grid;

-- ── 3) Redefine the profiles privileged-column guard without is_admin() ──────
-- role/is_active are no longer client-mutable: staff identity lives in
-- staff_members and profiles.role is customer-identity only. Block the change
-- for Data API roles (authenticated/anon); server-side (service_role) and
-- SECURITY DEFINER paths run as other roles and pass, so admin-driven changes
-- still work without a role-table lookup here.
create or replace function public.protect_profiles_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (old.role is distinct from new.role
      or old.is_active is distinct from new.is_active)
     and current_user in ('authenticated', 'anon') then
    raise exception 'Privileged profile columns (role, is_active) are not user-mutable.';
  end if;
  return new;
end
$$;

-- ── 4) Drop the function; all references are removed above ────────────────────
drop function if exists public.is_admin();
