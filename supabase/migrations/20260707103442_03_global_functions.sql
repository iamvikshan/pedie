-- PL/pgSQL UUIDv7 Generator (PostgreSQL 13-17 compliant)
CREATE OR REPLACE FUNCTION public.gen_random_uuid_v7()
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_bytes bytea;
BEGIN
  v_bytes := overlay(
    uuid_send(gen_random_uuid())
    placing substring(int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
    from 1 for 6
  );
  -- Set version bits to 0111 (UUIDv7) using LSB-first index mapping (byte 6 bits 4-7 correspond to offsets 52-55)
  v_bytes := set_bit(v_bytes, 52, 1);
  v_bytes := set_bit(v_bytes, 53, 1);
  v_bytes := set_bit(v_bytes, 54, 1);
  v_bytes := set_bit(v_bytes, 55, 0);
  -- Set RFC 9562 variant bits to 10 using LSB-first index mapping (byte 8 bits 6-7 correspond to offsets 70-71)
  v_bytes := set_bit(v_bytes, 70, 0);
  v_bytes := set_bit(v_bytes, 71, 1);
  RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.gen_random_uuid_v7() FROM PUBLIC;

-- Reusable timestamp trigger function
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Secure timestamp trigger function
ALTER FUNCTION public.set_current_timestamp_updated_at() SET search_path = 'public';
REVOKE EXECUTE ON FUNCTION public.set_current_timestamp_updated_at() FROM PUBLIC;

-- Admin auth helper
CREATE OR REPLACE FUNCTION public.is_admin() 
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;
