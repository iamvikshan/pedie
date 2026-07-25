-- Staff RBAC: roster, permission matrix, authorize(), post-auth landing, and the
-- custom access-token hook. Objects live in `public` — RLS + authorize() are the
-- real security boundary, and the storefront⇏admin split is enforced in app code
-- (lib/admin, components/admin, the import-boundary lint), not by a separate
-- schema. Since a staff schema would have to be PostgREST-exposed anyway (Refine /
-- supabase-js), the schema bought us nothing it didn't cost back in ceremony, so
-- these are plain `public` objects. No affixes — names read cleanly. Idempotent +
-- forward-only.
--
-- Every staff table is RLS-gated by public.authorize() and the roster is the
-- source of truth (is_active ⇒ instant revoke). The service-role key stays
-- server-side only. The access-token hook is enabled in config.toml
-- ([auth.hook.custom_access_token]) so the Supabase previews integration carries
-- it to prod on merge — this migration only creates the function.

-- ── Roles ───────────────────────────────────────────────────────────────────
do $$ begin
  create type public.staff_role as enum
    ('owner', 'manager', 'ops', 'finance', 'inspector', 'dispatch', 'viewer');
exception when duplicate_object then null; end $$;

-- ── Roster: single source of truth for "is staff + which role" ───────────────
create table if not exists public.staff_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.staff_role not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);
alter table public.staff_members enable row level security;

create or replace trigger set_staff_members_updated_at
  before update on public.staff_members
  for each row execute function public.set_current_timestamp_updated_at();

-- ── Permission grant matrix (owner short-circuits; not stored) ───────────────
create table if not exists public.role_permissions (
  role       public.staff_role not null,
  permission text not null,
  primary key (role, permission)
);
alter table public.role_permissions enable row level security;

insert into public.role_permissions (role, permission) values
  -- viewer — read-only across the board
  ('viewer', 'orders.read'), ('viewer', 'units.read'), ('viewer', 'catalog.read'),
  ('viewer', 'payments.read'), ('viewer', 'deliveries.read'), ('viewer', 'rma.read'),
  ('viewer', 'tradein.read'), ('viewer', 'repairs.read'), ('viewer', 'customers.read'),
  ('viewer', 'discounts.read'), ('viewer', 'content.read'), ('viewer', 'comms.read'),
  ('viewer', 'analytics.read'),
  -- inspector — units intake / grading
  ('inspector', 'orders.read'), ('inspector', 'catalog.read'), ('inspector', 'units.read'),
  ('inspector', 'units.write'), ('inspector', 'units.grade'), ('inspector', 'rma.write'),
  ('inspector', 'repairs.write'),
  -- dispatch — fulfilment + deliveries
  ('dispatch', 'orders.read'), ('dispatch', 'orders.write'), ('dispatch', 'units.read'),
  ('dispatch', 'deliveries.read'), ('dispatch', 'deliveries.write'),
  -- finance — money surfaces
  ('finance', 'orders.read'), ('finance', 'orders.refund'), ('finance', 'payments.read'),
  ('finance', 'payments.reverse'), ('finance', 'payments.payout'),
  ('finance', 'customers.read'), ('finance', 'customers.pii'),
  ('finance', 'analytics.read'), ('finance', 'audit.read'),
  -- ops / support — day-to-day order + customer ops
  ('ops', 'orders.read'), ('ops', 'orders.write'), ('ops', 'units.read'),
  ('ops', 'catalog.read'), ('ops', 'rma.read'), ('ops', 'rma.write'),
  ('ops', 'tradein.read'), ('ops', 'tradein.write'), ('ops', 'deliveries.read'),
  ('ops', 'deliveries.write'), ('ops', 'customers.read'), ('ops', 'comms.read'),
  ('ops', 'comms.write'),
  -- manager — catalog / merchandising + most writes (no money-out, staff, settings)
  ('manager', 'orders.read'), ('manager', 'orders.write'), ('manager', 'units.read'),
  ('manager', 'units.write'), ('manager', 'units.grade'), ('manager', 'catalog.read'),
  ('manager', 'catalog.write'), ('manager', 'collections.write'),
  ('manager', 'discounts.read'), ('manager', 'discounts.write'),
  ('manager', 'content.read'), ('manager', 'content.write'),
  ('manager', 'customers.read'), ('manager', 'customers.pii'),
  ('manager', 'deliveries.read'), ('manager', 'deliveries.write'),
  ('manager', 'rma.read'), ('manager', 'rma.write'), ('manager', 'tradein.read'),
  ('manager', 'tradein.write'), ('manager', 'repairs.read'), ('manager', 'repairs.write'),
  ('manager', 'comms.read'), ('manager', 'comms.write'), ('manager', 'analytics.read'),
  ('manager', 'audit.read')
on conflict (role, permission) do nothing;

-- ── Helpers ──────────────────────────────────────────────────────────────────
-- Caller's active staff role (roster-backed ⇒ instant revocation).
create or replace function public.current_staff_role()
returns public.staff_role
language sql stable security definer set search_path = ''
as $$
  select sm.role
  from public.staff_members sm
  where sm.user_id = (select auth.uid()) and sm.is_active
$$;

-- The gate every admin RLS policy / RPC calls. Wrap in (select public.authorize(...))
-- inside policies so the planner evaluates it once per query.
create or replace function public.authorize(p_permission text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role public.staff_role := public.current_staff_role();
begin
  if v_role is null then
    return false;
  end if;
  if v_role = 'owner' then
    return true;  -- owner holds every permission
  end if;
  return exists (
    select 1 from public.role_permissions rp
    where rp.role = v_role and rp.permission = p_permission
  );
end
$$;

-- ── Post-auth landing (role → path) ──────────────────────────────────────────
create table if not exists public.role_landing (
  role public.staff_role primary key,
  path text not null
);
alter table public.role_landing enable row level security;

insert into public.role_landing (role, path) values
  ('owner', '/elpida'), ('manager', '/elpida'), ('ops', '/elpida/orders'),
  ('finance', '/elpida/payments'), ('inspector', '/elpida/units/intake'),
  ('dispatch', '/elpida/deliveries'), ('viewer', '/elpida')
on conflict (role) do nothing;

-- Landing path for a user (NULL ⇒ not active staff ⇒ caller routes elsewhere).
create or replace function public.post_auth_landing(p_user uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select rl.path
  from public.role_landing rl
  join public.staff_members sm on sm.role = rl.role
  where sm.user_id = p_user and sm.is_active
$$;

-- ── Custom access-token hook: mirror staff_role into JWT app_metadata ────────
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role   public.staff_role;
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_meta   jsonb := coalesce(v_claims -> 'app_metadata', '{}'::jsonb);
begin
  select sm.role into v_role
  from public.staff_members sm
  where sm.user_id = (event ->> 'user_id')::uuid and sm.is_active;

  if v_role is not null then
    v_meta := jsonb_set(v_meta, '{staff_role}', to_jsonb(v_role::text), true);
    v_meta := jsonb_set(v_meta, '{is_staff}', 'true'::jsonb, true);
  else
    v_meta := jsonb_set(v_meta, '{is_staff}', 'false'::jsonb, true);
    v_meta := v_meta - 'staff_role';  -- never let a stale claim linger
  end if;

  v_claims := jsonb_set(v_claims, '{app_metadata}', v_meta, true);
  return jsonb_set(event, '{claims}', v_claims, true);
end
$$;

-- ── RLS ──────────────────────────────────────────────────────────────────────
drop policy if exists staff_members_self_read on public.staff_members;
create policy staff_members_self_read on public.staff_members
  for select to authenticated
  using ((select auth.uid()) = user_id or (select public.authorize('staff.read')));

drop policy if exists staff_members_manage on public.staff_members;
create policy staff_members_manage on public.staff_members
  for all to authenticated
  using ((select public.authorize('staff.manage')))
  with check ((select public.authorize('staff.manage')));

drop policy if exists role_permissions_read on public.role_permissions;
create policy role_permissions_read on public.role_permissions
  for select to authenticated
  using ((select public.authorize('staff.read')));

drop policy if exists role_landing_read on public.role_landing;
create policy role_landing_read on public.role_landing
  for select to authenticated
  using ((select public.current_staff_role()) is not null);

-- ── Grants ───────────────────────────────────────────────────────────────────
-- Data API reaches these via PostgREST; RLS + authorize() gate every row. The
-- staff tables carry no anon grant (auto_expose_new_tables is off, but revoke
-- explicitly so a future toggle can't leak the roster at the grant layer).
revoke all on public.staff_members, public.role_permissions, public.role_landing from anon;
grant select on public.staff_members, public.role_permissions, public.role_landing to authenticated;
grant insert, update, delete on public.staff_members to authenticated;  -- gated by staff.manage RLS

revoke execute on function public.authorize (text) from public;
grant execute on function
  public.authorize (text), public.current_staff_role(), public.post_auth_landing (uuid)
  to authenticated;

-- service_role: full access for server-side / Edge Function paths.
grant all on public.staff_members, public.role_permissions, public.role_landing to service_role;
grant execute on function
  public.authorize (text), public.current_staff_role(), public.post_auth_landing (uuid)
  to service_role;

-- Access-token hook: only the auth admin runs it; it must read the roster.
grant usage on schema public to supabase_auth_admin;
grant select on public.staff_members to supabase_auth_admin;
grant execute on function public.custom_access_token_hook (jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook (jsonb)
  from authenticated, anon, public;
