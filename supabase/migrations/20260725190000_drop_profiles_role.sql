-- Drop the vestigial profiles.role (and its user_role enum). Post-restructure,
-- staff authority is the staff_members roster -- users are enrolled INTO roles,
-- not stamped with a role on the customer record. profiles.role was a second,
-- now-authority-less source of truth (nothing reads it: authorize() and the
-- access-token hook read staff_members) -- i.e. the poison. Forward-only +
-- idempotent.
--
-- Confirmed on the roster DB before writing: user_role is used ONLY by
-- profiles.role; the remaining profiles policies (owner_read/owner_update) key
-- on auth.uid(); no index or view references role.

-- New-user trigger no longer stamps a role onto the profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, first_name, last_name, email, is_active)
  values (
    new.id,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    new.email,
    true
  );
  return new;
end
$$;

-- Privileged-column guard now protects only is_active (role is gone). Blocks the
-- Data API roles (authenticated/anon) from self-mutating it; server-side
-- (service_role) and SECURITY DEFINER paths run as other roles and pass.
create or replace function public.protect_profiles_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_active is distinct from new.is_active
     and current_user in ('authenticated', 'anon') then
    raise exception 'Privileged profile column (is_active) is not user-mutable.';
  end if;
  return new;
end
$$;

-- Drop the column, then the now-unused enum.
alter table public.profiles drop column if exists role;
drop type if exists public.user_role;
