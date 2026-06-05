ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS email text, 
  ADD COLUMN IF NOT EXISTS identicon_url text, 
  ADD COLUMN IF NOT EXISTS banner_url text;

UPDATE public.profiles p 
SET email = u.email 
FROM auth.users u 
WHERE p.id = u.id AND p.email IS NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  INSERT INTO public.profiles (id, first_name, last_name, email, avatar_url, identicon_url, banner_url, role)
  VALUES (
    NEW.id,
    raw_first,
    raw_last,
    NEW.email,
    NULL,
    NULL,
    NULL,
    'customer'
  );
  RETURN NEW;
END;
$function$;
