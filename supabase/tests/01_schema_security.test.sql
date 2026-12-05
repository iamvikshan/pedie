BEGIN;

SELECT plan(3);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('v', 'm')
      AND NOT EXISTS (
        SELECT 1
        FROM pg_options_to_table(c.reloptions)
        WHERE option_name = 'security_invoker'
          AND CASE
            WHEN option_name = 'security_invoker' THEN option_value::boolean
            ELSE false
          END
      )
  ),
  0,
  'All public views must set security_invoker = true'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS opt
        WHERE opt LIKE 'search_path=%'
      )
  ),
  0,
  'All SECURITY DEFINER functions in public must pin search_path'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM (
      VALUES
        ('checkout_bag'),
        ('init_payment_attempt'),
        ('complete_payment_attempt'),
        ('fail_payment_attempt'),
        ('settle_payment_attempt'),
        ('claim_payment_outbox'),
        ('record_unmatched_mpesa_callback'),
        ('reserve_receipt_resend'),
        ('release_receipt_resend'),
        ('restore_stock_on_order_cancel'),
        ('check_discount_expiry'),
        ('expire_stale_payment_due_orders')
    ) AS expected(proname)
    LEFT JOIN pg_proc p
      ON p.proname = expected.proname
      AND p.pronamespace = 'public'::regnamespace
      AND p.prosecdef = true
    WHERE p.oid IS NULL
       OR NOT COALESCE('search_path=""' = ANY(p.proconfig), false)
  ),
  0,
  'Hardened SECURITY DEFINER functions must exist, stay SECURITY DEFINER, and set search_path = '''''
);

SELECT * FROM finish();

ROLLBACK;
