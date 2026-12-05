-- Ensure remaining SECURITY DEFINER functions pin search_path to ''
ALTER FUNCTION public.check_discount_expiry() SET search_path = '';
ALTER FUNCTION public.expire_stale_payment_due_orders(integer) SET search_path = '';
