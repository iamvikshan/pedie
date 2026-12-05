BEGIN;

SELECT plan(15);

-- product_variants.color defaults to 'N/A', but the dictionary is populated by
-- the production seed dump, not by the migrations.
INSERT INTO public.color_dictionary (name, hex_code, family)
VALUES ('N/A', '#000000', 'unknown')
ON CONFLICT (name) DO NOTHING;

-- Fixture setup inside rolled-back transaction
WITH brand AS (
  INSERT INTO public.brands (name, slug)
  VALUES ('pgTAP Brand', 'pgtap-brand-' || gen_random_uuid())
  RETURNING id
),
prod AS (
  INSERT INTO public.products (brand_id, name, slug)
  SELECT id, 'pgTAP Product', 'pgtap-product-' || gen_random_uuid() FROM brand
  RETURNING id
),
var AS (
  INSERT INTO public.product_variants (product_id, name, slug)
  SELECT id, 'pgTAP Variant', 'pgtap-variant-' || gen_random_uuid() FROM prod
  RETURNING id
),
off AS (
  INSERT INTO public.offers (
    sku, variant_id, list_price, sale_price, landed_cost, quantity, status, offer_type
  )
  SELECT
    'PGTAP-SKU-' || gen_random_uuid(), id, 1500, 1500, 1000, 2, 'active', 'standard'
  FROM var
  RETURNING id
),
ord1 AS (
  INSERT INTO public.orders (status, total_amount, currency, sid)
  VALUES ('bag', 1500, 'KES', 'pgtap-sess-1')
  RETURNING id
),
ord2 AS (
  INSERT INTO public.orders (status, total_amount, currency, sid)
  VALUES ('bag', 1500, 'KES', 'pgtap-sess-2')
  RETURNING id
),
oi1 AS (
  INSERT INTO public.order_items (order_id, offer_id, quantity)
  SELECT ord1.id, off.id, 1 FROM ord1, off
  RETURNING id
),
oi2 AS (
  INSERT INTO public.order_items (order_id, offer_id, quantity)
  SELECT ord2.id, off.id, 1 FROM ord2, off
  RETURNING id
)
SELECT
  off.id AS offer_id,
  ord1.id AS order1_id,
  ord2.id AS order2_id
INTO TEMP TABLE _pgtap_ctx
FROM off, ord1, ord2, oi1, oi2;

-- 1. checkout_bag transitions both bags to payment_due and reserves stock (2 -> 0)
SELECT lives_ok(
  $sql$
  DO $$
  BEGIN
    PERFORM public.checkout_bag((SELECT order1_id FROM _pgtap_ctx), 'pgtap-sess-1');
    PERFORM public.checkout_bag((SELECT order2_id FROM _pgtap_ctx), 'pgtap-sess-2');
  END $$;
  $sql$,
  'checkout_bag converts both active bags to payment_due'
);

-- 2. init_payment_attempt creates an open attempt
SELECT isnt(
  (
    SELECT public.init_payment_attempt(
      (SELECT order1_id FROM _pgtap_ctx),
      'mpesa'::public.payment_method,
      1500,
      'KES'
    )
  ),
  NULL::uuid,
  'init_payment_attempt returns a new attempt UUID'
);

-- 3. Partial unique index blocks a second concurrent open attempt per order
SELECT throws_ok(
  format(
    'INSERT INTO public.payment_attempts (order_id, method, amount, currency, status) VALUES (%L, ''mpesa'', 1500, ''KES'', ''initiated'')',
    (SELECT order1_id FROM _pgtap_ctx)
  ),
  '23505',
  NULL,
  'idx_payment_attempts_one_open_per_order prevents two concurrent open attempts'
);

-- 4. complete_payment_attempt binds gateway_tx_id and moves status to pending_gateway
SELECT lives_ok(
  format(
    'SELECT public.complete_payment_attempt((SELECT id FROM public.payment_attempts WHERE order_id = %L AND status = ''initiated''), ''pgtap-tx-1'')',
    (SELECT order1_id FROM _pgtap_ctx)
  ),
  'complete_payment_attempt transitions initiated attempt to pending_gateway'
);

-- 5. settle_payment_attempt settles order1 to processing
SELECT is(
  (
    SELECT outcome
    FROM public.settle_payment_attempt(
      'pgtap-tx-1',
      'mpesa'::public.payment_method,
      'PGTAP-RCPT-1',
      '{"source":"pgtap"}'::jsonb,
      (SELECT order1_id FROM _pgtap_ctx),
      true,
      false
    )
  ),
  'settled',
  'settle_payment_attempt settles valid attempt'
);

-- 6. Re-running settle_payment_attempt with same gateway_tx_id is idempotent
SELECT is(
  (
    SELECT outcome
    FROM public.settle_payment_attempt(
      'pgtap-tx-1',
      'mpesa'::public.payment_method,
      'PGTAP-RCPT-1',
      '{"source":"pgtap"}'::jsonb,
      (SELECT order1_id FROM _pgtap_ctx),
      true,
      false
    )
  ),
  'already_settled',
  'settle_payment_attempt is idempotent on replay'
);

-- 7. Prepare second attempt and quarantine into paid_refund_required
SELECT lives_ok(
  $sql$
  DO $$
  DECLARE v_att uuid;
  BEGIN
    v_att := public.init_payment_attempt(
      (SELECT order2_id FROM _pgtap_ctx),
      'mpesa'::public.payment_method,
      1500,
      'KES'
    );
    PERFORM public.complete_payment_attempt(v_att, 'pgtap-tx-2');
  END $$;
  $sql$,
  'Prepare second attempt for quarantine check'
);

SELECT is(
  (
    SELECT order_status::text
    FROM public.settle_payment_attempt(
      'pgtap-tx-2',
      'mpesa'::public.payment_method,
      'PGTAP-RCPT-2',
      '{"source":"pgtap"}'::jsonb,
      (SELECT order2_id FROM _pgtap_ctx),
      true,
      true
    )
  ),
  'paid_refund_required',
  'settle_payment_attempt quarantines order to paid_refund_required when requested'
);

-- 8. Quarantine restored order2 stock (0 -> 1), and cancelling order1 restores its stock (1 -> 2)
UPDATE public.orders
SET status = 'cancelled'::public.order_status
WHERE id = (SELECT order1_id FROM _pgtap_ctx);

SELECT is(
  (SELECT quantity FROM public.offers WHERE id = (SELECT offer_id FROM _pgtap_ctx)),
  2,
  'quarantine and order cancellation restore offer quantity once per order'
);

-- 9. claim_payment_outbox claims pending rows and advances attempts
SELECT ok(
  (
    SELECT count(*) >= 1
    FROM public.claim_payment_outbox(10)
    WHERE order_id = (SELECT order1_id FROM _pgtap_ctx)
  ),
  'claim_payment_outbox claims pending outbox event for settled order'
);

-- 10. claim_payment_outbox skips leased processing rows until next_attempt_at expires
SELECT is(
  (
    SELECT count(*)::integer
    FROM public.claim_payment_outbox(10)
    WHERE order_id = (SELECT order1_id FROM _pgtap_ctx)
  ),
  0,
  'claim_payment_outbox does not re-claim active lease'
);

-- 11. reserve_receipt_resend allows first reservation and returns token
SELECT ok(
  (
    SELECT allowed AND reservation_token IS NOT NULL
    FROM public.reserve_receipt_resend(
      (SELECT order1_id FROM _pgtap_ctx),
      'pgtap@example.com',
      60,
      3
    )
  ),
  'reserve_receipt_resend grants first reservation with token'
);

-- 12. Immediate second reserve_receipt_resend is blocked by cooldown
SELECT is(
  (
    SELECT allowed
    FROM public.reserve_receipt_resend(
      (SELECT order1_id FROM _pgtap_ctx),
      'pgtap@example.com',
      60,
      3
    )
  ),
  false,
  'reserve_receipt_resend enforces cooldown window'
);

-- 13. release_receipt_resend clears reservation for that token
SELECT lives_ok(
  $sql$
  DO $$
  DECLARE v_token timestamptz;
  BEGIN
    SELECT last_attempt_at INTO v_token
    FROM public.notification_log
    WHERE dedupe_key = 'payment_confirmation:' || (SELECT order1_id FROM _pgtap_ctx)::text;
    PERFORM public.release_receipt_resend((SELECT order1_id FROM _pgtap_ctx), v_token);
  END $$;
  $sql$,
  'release_receipt_resend executes cleanly with matching token'
);

-- 14. After release_receipt_resend, reserve_receipt_resend succeeds again
SELECT is(
  (
    SELECT allowed
    FROM public.reserve_receipt_resend(
      (SELECT order1_id FROM _pgtap_ctx),
      'pgtap@example.com',
      60,
      3
    )
  ),
  true,
  'release_receipt_resend allows immediate retry'
);

SELECT * FROM finish();

ROLLBACK;
