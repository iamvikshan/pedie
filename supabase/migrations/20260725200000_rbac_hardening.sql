-- RBAC hardening from the PR #136 review. Forward-only; refines objects created
-- in 20260725170000.

-- ── 1) post_auth_landing: self-scoped (was a staff-membership oracle) ────────
-- The (p_user uuid) form let any caller probe an arbitrary UUID for staff
-- membership + role-derived landing, and EXECUTE was never revoked from PUBLIC.
-- Replace with a no-arg function keyed to auth.uid() — a caller only ever learns
-- their OWN landing — and lock EXECUTE to authenticated/service_role.
drop function if exists public.post_auth_landing(uuid);

create or replace function public.post_auth_landing()
returns text
language sql stable security definer set search_path = ''
as $$
  select rl.path
  from public.role_landing rl
  join public.staff_members sm on sm.role = rl.role
  where sm.user_id = (select auth.uid()) and sm.is_active
$$;

revoke execute on function public.post_auth_landing() from public, anon;
grant execute on function public.post_auth_landing() to authenticated, service_role;

-- current_staff_role() is already self-scoped (auth.uid()), but was likewise
-- left EXECUTE-able by PUBLIC. Tighten to match.
revoke execute on function public.current_staff_role() from public, anon;
grant execute on function public.current_staff_role() to authenticated, service_role;

-- ── 2) custom_access_token_hook: fail-open on unexpected payloads ────────────
-- The hook runs on every token issuance; a malformed/absent user_id previously
-- raised on the ::uuid cast and could block auth entirely. Guard the cast and
-- the whole body so any unexpected input returns the event unchanged (fail
-- open) rather than failing token issuance.
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role   public.staff_role;
  v_uid    uuid;
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_meta   jsonb := coalesce(v_claims -> 'app_metadata', '{}'::jsonb);
begin
  begin
    v_uid := (event ->> 'user_id')::uuid;
  exception when others then
    return event;  -- malformed user_id → never block token issuance
  end;

  select sm.role into v_role
  from public.staff_members sm
  where sm.user_id = v_uid and sm.is_active;

  if v_role is not null then
    v_meta := jsonb_set(v_meta, '{staff_role}', to_jsonb(v_role::text), true);
    v_meta := jsonb_set(v_meta, '{is_staff}', 'true'::jsonb, true);
  else
    v_meta := jsonb_set(v_meta, '{is_staff}', 'false'::jsonb, true);
    v_meta := v_meta - 'staff_role';  -- never let a stale claim linger
  end if;

  v_claims := jsonb_set(v_claims, '{app_metadata}', v_meta, true);
  return jsonb_set(event, '{claims}', v_claims, true);
exception when others then
  return event;  -- any unexpected failure → fail open
end
$$;

grant execute on function public.custom_access_token_hook (jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook (jsonb)
  from authenticated, anon, public;
