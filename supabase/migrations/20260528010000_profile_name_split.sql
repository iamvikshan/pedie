-- 1. Add strict first and last name columns
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name text;

-- 2. Safely populate name fields from existing full_name entries before dropping columns
UPDATE public.profiles SET
  first_name = split_part(full_name, ' ', 1),
  last_name = substring(full_name from position(' ' in full_name) + 1)
WHERE first_name IS NULL AND last_name IS NULL;

UPDATE public.profiles SET last_name = NULL WHERE last_name = full_name OR last_name = '';

-- 3. Drop legacy name and username columns to remove technical debt
ALTER TABLE public.profiles DROP COLUMN IF EXISTS full_name;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS username;

-- 4. Deploy the Google OAuth Waterfall Trigger for auth.users inserts
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  raw_first text;
  raw_last text;
  raw_full text;
BEGIN
  raw_full := COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', '');
  
  raw_first := COALESCE(
    NEW.raw_user_meta_data ->> 'first_name', 
    NEW.raw_user_meta_data ->> 'given_name', 
    split_part(raw_full, ' ', 1)
  );
  
  raw_last := COALESCE(
    NEW.raw_user_meta_data ->> 'last_name', 
    NEW.raw_user_meta_data ->> 'family_name', 
    substring(raw_full from position(' ' in raw_full) + 1)
  );

  IF raw_last = raw_full OR raw_last = '' THEN raw_last := NULL; END IF;
  IF raw_first = '' THEN raw_first := NULL; END IF;

  INSERT INTO public.profiles (id, first_name, last_name, avatar_url, role)
  VALUES (
    NEW.id,
    raw_first,
    raw_last,
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture'),
    'customer'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
