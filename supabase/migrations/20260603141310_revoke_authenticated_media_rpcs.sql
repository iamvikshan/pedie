-- Revoke execute permissions on global media RPCs from PUBLIC, anon, and authenticated roles to secure SECURITY DEFINER functions.

REVOKE EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.global_rename_asset(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.global_decouple_asset(text) FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.global_rename_asset(text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.global_decouple_asset(text) FROM anon;

REVOKE EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.global_rename_asset(text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.global_decouple_asset(text) FROM authenticated;
