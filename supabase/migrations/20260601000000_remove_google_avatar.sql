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

  INSERT INTO public.profiles (id, first_name, last_name, avatar_url, role)
  VALUES (
    NEW.id,
    raw_first,
    raw_last,
    NULL,
    'customer'
  );
  RETURN NEW;
END;
$function$;

UPDATE public.profiles 
SET avatar_url = NULL 
WHERE avatar_url LIKE '%googleusercontent.com%';
