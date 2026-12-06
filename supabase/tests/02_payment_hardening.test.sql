BEGIN;

SELECT plan(21);

-- Isolate the oldest-first outbox claims; this is rolled back with the fixtures.
TRUNCATE public.payment_outbox;

-- Fixture setup inside rolled-back transaction
WITH color AS (
  INSERT INTO public.color_dictionary (name, hex_code, family)
  VALUES ('pgtap-color-' || gen_random_uuid(), '#000000', 'unknown')
  RETURNING name
),
brand AS (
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
  INSERT INTO public.product_variants (product_id, name, slug, color)
  SELECT prod.id, 'pgTAP Variant', 'pgtap-variant-' || gen_random_uuid(), color.name
  FROM prod CROSS JOIN color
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
  'checkout_bag completes for both active bags'
);

SELECT is(
  (SELECT count(*) FROM public.orders, _pgtap_ctx
   WHERE id IN (order1_id, order2_id) AND status = 'payment_due'),
  2::bigint,
  'checkout_bag moves both orders to payment_due'
);

SELECT is(
  (SELECT quantity FROM public.offers WHERE id = (SELECT offer_id FROM _pgtap_ctx)),
  0,
  'checkout_bag reserves both units'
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

-- 8. Quarantine restores order2 stock; cancellation restores order1 stock.
SELECT is(
  (SELECT quantity FROM public.offers WHERE id = (SELECT offer_id FROM _pgtap_ctx)),
  1,
  'quarantine restores one unit before cancellation'
);
UPDATE public.orders
SET status = 'cancelled'::public.order_status
WHERE id = (SELECT order1_id FROM _pgtap_ctx);

SELECT is(
  (SELECT quantity FROM public.offers WHERE id = (SELECT offer_id FROM _pgtap_ctx)),
  2,
  'quarantine and order cancellation restore offer quantity once per order'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.payment_outbox
    WHERE order_id = (SELECT order1_id FROM _pgtap_ctx)
      AND event_type = 'payment_receipt' AND status = 'pending'
  ),
  'settlement queues a pending payment receipt for order1'
);

-- 9. Defer unrelated backlog inside this rolled-back transaction so claim_payment_outbox(10) deterministically reaches fixture rows
UPDATE public.payment_outbox
SET next_attempt_at = now() + interval '1 day'
WHERE order_id NOT IN (
  SELECT order1_id FROM _pgtap_ctx
  UNION ALL
  SELECT order2_id FROM _pgtap_ctx
)
  AND status IN ('pending', 'processing');

-- claim_payment_outbox claims pending rows and advances attempts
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

-- 10b. claim_payment_outbox reclaims expired processing leases and advances attempts/lease
UPDATE public.payment_outbox
SET next_attempt_at = now() - interval '1 second'
WHERE order_id = (SELECT order1_id FROM _pgtap_ctx)
  AND status = 'processing';

CREATE TEMP TABLE _pgtap_reclaimed_outbox AS
SELECT id, attempts, next_attempt_at
FROM public.claim_payment_outbox(10)
WHERE order_id = (SELECT order1_id FROM _pgtap_ctx);

SELECT is(
  (SELECT count(*)::integer FROM _pgtap_reclaimed_outbox),
  1,
  'claim_payment_outbox reclaims expired processing lease'
);

SELECT ok(
  (
    SELECT attempts >= 2 AND next_attempt_at > now()
    FROM _pgtap_reclaimed_outbox
    LIMIT 1
  ),
  'claim_payment_outbox increments attempts and advances lease on reclaim'
);

-- 11. reserve_receipt_resend allows first reservation and returns token
CREATE TEMP TABLE _pgtap_receipt_reservation AS
SELECT allowed, reservation_token
FROM public.reserve_receipt_resend(
  (SELECT order1_id FROM _pgtap_ctx),
  'pgtap@example.com',
  60,
  3
);

SELECT ok(
  (SELECT allowed AND reservation_token IS NOT NULL FROM _pgtap_receipt_reservation),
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
  SELECT public.release_receipt_resend(
    (SELECT order1_id FROM _pgtap_ctx),
    (SELECT reservation_token FROM _pgtap_receipt_reservation)
  );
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
