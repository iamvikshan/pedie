-- SQL Migration: Authentication and Database Hardening
-- Addresses privilege escalation, email privacy, and missing RLS policies on reviews and wishlist.

-- 1. Bind Immutability Trigger to Profiles Table
DROP TRIGGER IF EXISTS check_role_immutability ON public.profiles;
CREATE TRIGGER check_role_immutability
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_role_immutability();

-- 2. Drop the Public resolve_username RPC Function to Stop Email Harvesting
DROP FUNCTION IF EXISTS public.resolve_username(text);

-- 3. Define RLS Policies for Reviews Table
DROP POLICY IF EXISTS "reviews_public_read" ON public.reviews;
CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "reviews_owner_insert" ON public.reviews;
CREATE POLICY "reviews_owner_insert" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "reviews_owner_update" ON public.reviews;
CREATE POLICY "reviews_owner_update" ON public.reviews
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "reviews_owner_delete" ON public.reviews;
CREATE POLICY "reviews_owner_delete" ON public.reviews
  FOR DELETE USING (auth.uid() = user_id);

-- 4. Define RLS Policies for Wishlist Table
DROP POLICY IF EXISTS "wishlist_owner_all" ON public.wishlist;
CREATE POLICY "wishlist_owner_all" ON public.wishlist
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 5. Explicitly Enable Row Level Security (RLS) on reviews and wishlist
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;

-- 6. Trigger to Sync profiles.role to auth.users.raw_app_meta_data
CREATE OR REPLACE FUNCTION public.sync_profile_role_to_user()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = 
    coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', NEW.role)
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sync_profile_role ON public.profiles;
CREATE TRIGGER trg_sync_profile_role
  AFTER INSERT OR UPDATE OF role ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_role_to_user();

