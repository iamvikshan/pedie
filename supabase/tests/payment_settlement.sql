BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(70);

INSERT INTO brands (id, name, slug)
VALUES ('00000000-0000-4000-8000-000000000b01', 'Test Brand', 'test-brand-pgtap');
INSERT INTO products (id, brand_id, name, slug)
VALUES ('00000000-0000-4000-8000-000000000c01', '00000000-0000-4000-8000-000000000b01', 'Test Phone', 'test-phone-pgtap');
INSERT INTO product_variants (id, product_id, name, slug)
VALUES ('00000000-0000-4000-8000-000000000f01', '00000000-0000-4000-8000-000000000c01', 'Test Variant', 'test-variant-pgtap');
INSERT INTO offers (id, sku, variant_id, landed_cost, list_price, sale_price, quantity, offer_type, status)
VALUES ('00000000-0000-4000-8000-000000000a01', 'SKU-PGTAP-1', '00000000-0000-4000-8000-000000000f01', 50, 100, 100, 5, 'standard', 'active'),
       ('00000000-0000-4000-8000-000000000a02', 'SKU-PGTAP-2', '00000000-0000-4000-8000-000000000f01', 50, 100, 100, 5, 'standard', 'active');

INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000001', 'receipt-test', 'payment_due', 100),
       ('00000000-0000-4000-8000-000000000002', 'paypal-test', 'bag', 100);

INSERT INTO order_items (order_id, offer_id, quantity, unit_price, product_name, sku)
VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000a01', 1, 100, 'Test Phone', 'SKU-PGTAP-1');

UPDATE orders SET status = 'payment_due' WHERE id = '00000000-0000-4000-8000-000000000002';

CREATE TEMP TABLE reservation AS
SELECT reservation_token FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000001','test@example.org',3,60);
-- An automatic claim advances dispatch time before the reserved resend fails.
UPDATE notification_log SET status = 'pending', last_attempt_at = clock_timestamp() + interval '1 second'
WHERE order_id = '00000000-0000-4000-8000-000000000001';
UPDATE notification_log SET status = 'failed'
WHERE order_id = '00000000-0000-4000-8000-000000000001';
SELECT release_receipt_resend('00000000-0000-4000-8000-000000000001', reservation_token) FROM reservation;
SELECT ok(resend_count = 0 AND resend_reserved_at IS NULL AND last_attempt_at > reservation_token,
          'release consumes the reservation and preserves the automatic claim timestamp')
FROM notification_log, reservation WHERE order_id = '00000000-0000-4000-8000-000000000001';

CREATE TEMP TABLE attempts (label text, id uuid);
INSERT INTO attempts VALUES ('old',init_payment_attempt('00000000-0000-4000-8000-000000000002','paypal',1,'USD'));
INSERT INTO attempts VALUES ('current',init_payment_attempt('00000000-0000-4000-8000-000000000002','paypal',1,'USD'));
CREATE FUNCTION pg_temp.capture(label text) RETURNS text LANGUAGE sql AS $$
    SELECT outcome FROM settle_payment_attempt(label, 'paypal', 'receipt-' || label,
      jsonb_build_object('status','COMPLETED','id',label,'purchase_units',jsonb_build_array(
        jsonb_build_object('reference_id','00000000-0000-4000-8000-000000000002','invoice_id',
          (SELECT a.id FROM attempts a WHERE a.label = $1)))),
      '00000000-0000-4000-8000-000000000002')
$$;
SELECT is(pg_temp.capture('current'),'settled','active PayPal capture binds before complete');
SELECT is(pg_temp.capture('old'),'quarantined_refund_required','older capture is quarantined');
SELECT ok(p.refund_required_at IS NOT NULL AND p.gateway_tx_id = 'old' AND o.settled_attempt_id <> p.id,
          'second charge is operator-visible on its original attempt without replacing settlement')
FROM attempts a JOIN payment_attempts p USING (id) JOIN orders o ON o.id = p.order_id WHERE a.label = 'old';
SELECT is(pg_temp.capture('old'),'quarantined_refund_required','quarantined replay remains quarantined');

INSERT INTO attempts VALUES ('mpesa',init_payment_attempt('00000000-0000-4000-8000-000000000001','mpesa',100,'KES'));
SELECT record_unmatched_mpesa_callback('mpesa-ref','mpesa-receipt',101.25,NULL);
SELECT complete_payment_attempt(id,'mpesa-ref') FROM attempts WHERE label = 'mpesa';
SELECT ok(amount = 100 AND collected_amount = 101.25 AND refund_required_at IS NOT NULL,
          'reconciliation preserves requested and collected amounts') FROM payment_attempts WHERE gateway_tx_id='mpesa-ref';
SELECT is((payload->>'collected_amount')::numeric,101.25,'refund event carries actual collection')
FROM payment_outbox WHERE attempt_id=(SELECT id FROM attempts WHERE label='mpesa');
SELECT is((SELECT count(*) FROM payment_attempts WHERE order_id='00000000-0000-4000-8000-000000000002'),2::bigint,'no synthetic PayPal attempt');
INSERT INTO orders (id, sid, status, created_at, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000003','expired','payment_due',now() - interval '31 minutes',100),
       ('00000000-0000-4000-8000-000000000004','sweep','payment_due',now() - interval '31 minutes',100);
SELECT throws_ok($q$SELECT init_payment_attempt('00000000-0000-4000-8000-000000000003','mpesa',100,'KES')$q$,
                 'PM002',NULL,'legacy initiation rejects the expired order');
INSERT INTO payment_attempts (order_id,method,amount,currency,gateway_tx_id)
VALUES ('00000000-0000-4000-8000-000000000003','mpesa',100,'KES','expired-ref');
SELECT is(outcome,'quarantined_refund_required','legacy settlement uses the same deadline')
FROM settle_payment_attempt('expired-ref','mpesa',p_collected_amount => 100);
SELECT is(collected_amount,100::numeric,'immediate callback records collection')
FROM payment_attempts WHERE gateway_tx_id='expired-ref';
SELECT expire_stale_payment_due_orders();
SELECT is(status::text,'cancelled','sweep applies the same legacy cutoff') FROM orders
WHERE id='00000000-0000-4000-8000-000000000004';

-- Batch 1B: concurrent M-Pesa guard & discount_restored_at transitions
INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000007', 'mpesa-live-guard', 'payment_due', 100);
SELECT ok(init_payment_attempt('00000000-0000-4000-8000-000000000007','mpesa',100,'KES') IS NOT NULL,
          'first M-Pesa attempt succeeds');
SELECT throws_ok($q$SELECT init_payment_attempt('00000000-0000-4000-8000-000000000007','mpesa',100,'KES')$q$,
                 'PM001', 'An M-Pesa payment is already in progress for order 00000000-0000-4000-8000-000000000007',
                 'live M-Pesa guard blocks concurrent M-Pesa');

INSERT INTO discounts (id, name, discount_code, discount_type, discount_value, current_uses, max_uses)
VALUES ('00000000-0000-4000-8000-0000000000d1', 'Test Coupon', 'BATCH1B', 'fixed', 10, 3, 5);

INSERT INTO orders (id, sid, status, amount_due_now, discount_id)
VALUES ('00000000-0000-4000-8000-000000000005', 'disc-quarantine', 'payment_due', 100, '00000000-0000-4000-8000-0000000000d1'),
       ('00000000-0000-4000-8000-000000000006', 'disc-cancel', 'payment_due', 100, '00000000-0000-4000-8000-0000000000d1');

UPDATE orders SET status = 'paid_refund_required' WHERE id = '00000000-0000-4000-8000-000000000005';
SELECT is(current_uses, 2, 'direct quarantine releases discount use once')
FROM discounts WHERE id = '00000000-0000-4000-8000-0000000000d1';

UPDATE orders SET updated_at = clock_timestamp() WHERE id = '00000000-0000-4000-8000-000000000005';
UPDATE orders SET status = 'refunded' WHERE id = '00000000-0000-4000-8000-000000000005';
SELECT is(current_uses, 2, 'refund after quarantine does not double-decrement discount use')
FROM discounts WHERE id = '00000000-0000-4000-8000-0000000000d1';

UPDATE orders SET status = 'cancelled' WHERE id = '00000000-0000-4000-8000-000000000006';
UPDATE orders SET status = 'paid_refund_required' WHERE id = '00000000-0000-4000-8000-000000000006';
UPDATE orders SET status = 'refunded' WHERE id = '00000000-0000-4000-8000-000000000006';
SELECT is(current_uses, 1, 'cancelled -> paid_refund_required -> refunded decrements discount use once')
FROM discounts WHERE id = '00000000-0000-4000-8000-0000000000d1';


-- Batch 1C: outbox max attempts sweep & notification_log shared lease mutex
INSERT INTO payment_outbox (id, order_id, event_type, status, attempts, next_attempt_at)
VALUES ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000005', 'test_cap', 'processing', 5, clock_timestamp() - interval '1 minute'),
       ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-000000000006', 'test_cap', 'pending', 5, clock_timestamp() - interval '1 minute');
SELECT count(*) FROM claim_payment_outbox(10, 5);
SELECT is(status::text, 'failed', 'expired processing outbox row at max attempts is swept to failed')
FROM payment_outbox WHERE id = '00000000-0000-4000-8000-0000000000e1';
SELECT is(status::text, 'failed', 'pending outbox row at max attempts is swept to failed')
FROM payment_outbox WHERE id = '00000000-0000-4000-8000-0000000000e2';

SELECT ok(
    (SELECT claimed AND lease_token IS NOT NULL
     FROM claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000006', 'payment_confirmation', '00000000-0000-4000-8000-000000000006', 'test@example.org', 120)),
    'automatic outbox claim acquires notification_log lease and token'
);
SELECT is(reason, 'in_progress', 'reserve_receipt_resend returns in_progress while automatic send lease is active')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000006', 'test@example.org', 60, 3);
SELECT ok(
    (SELECT NOT claimed AND lease_token IS NULL
     FROM claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000006', 'payment_confirmation', '00000000-0000-4000-8000-000000000006', 'test@example.org', 120)),
    'duplicate automatic claim is refused without token while lease is live'
);
UPDATE notification_log SET send_lease_expires_at = clock_timestamp() - interval '1 second'
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000006';
SELECT ok(
    (SELECT claimed AND lease_token IS NOT NULL
     FROM claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000006', 'payment_confirmation', '00000000-0000-4000-8000-000000000006', 'test@example.org', 120)),
    'expired lease allows takeover claim with new token'
);

CREATE TEMP TABLE reservation5 AS
SELECT reservation_token, lease_token FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000005', 'test@example.org', 60, 3);
SELECT ok(lease_token IS NOT NULL, 'reserve_receipt_resend returns lease_token on allowed reservation')
FROM reservation5;
SELECT ok(
    (SELECT NOT claimed AND lease_token IS NULL
     FROM claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000005', 'payment_confirmation', '00000000-0000-4000-8000-000000000005', 'test@example.org', 120)),
    'claim_notification_send refuses claim while manual resend lease is live'
);
UPDATE notification_log SET send_lease_expires_at = clock_timestamp() - interval '1 second'
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
SELECT ok(
    (SELECT claimed AND lease_token IS NOT NULL
     FROM claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000005', 'payment_confirmation', '00000000-0000-4000-8000-000000000005', 'test@example.org', 120)),
    'expired manual reservation allows automatic takeover claim'
);
CREATE TEMP TABLE claim5 AS
SELECT last_attempt_at, send_lease_expires_at, lease_token
FROM notification_log
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
SELECT ok(nl.lease_token <> r.lease_token, 'takeover claim rotates lease_token')
FROM notification_log nl, reservation5 r
WHERE nl.dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
SELECT release_receipt_resend('00000000-0000-4000-8000-000000000005', reservation_token) FROM reservation5;
SELECT ok(
    nl.last_attempt_at = c.last_attempt_at
    AND nl.send_lease_expires_at = c.send_lease_expires_at
    AND nl.lease_token = c.lease_token,
    'old reservation release preserves newer claim timestamp, lease, and lease_token'
)
FROM notification_log nl, claim5 c
WHERE nl.dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';

INSERT INTO payment_outbox (id, order_id, event_type, status, attempts, next_attempt_at)
VALUES ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-000000000005', 'test_dispatch', 'pending', 0, clock_timestamp() - interval '1 second');
CREATE TEMP TABLE claimed_outbox AS
SELECT id, status, attempts, next_attempt_at FROM claim_payment_outbox(10, 5)
WHERE id = '00000000-0000-4000-8000-0000000000e3';
SELECT ok(status = 'processing' AND attempts = 0, 'claim_payment_outbox claims without incrementing attempts')
FROM claimed_outbox;
SELECT is(
    (SELECT started FROM start_payment_outbox_attempt(id, next_attempt_at - interval '1 second', 5)),
    false,
    'start_payment_outbox_attempt rejects mismatched lease'
)
FROM claimed_outbox;
CREATE TEMP TABLE started_outbox AS
SELECT c.id, s.started, s.attempts AS started_attempts, s.lease_expires_at
FROM claimed_outbox c
CROSS JOIN LATERAL start_payment_outbox_attempt(c.id, c.next_attempt_at, 5) s;
SELECT ok(started AND started_attempts = 1 AND lease_expires_at > c.next_attempt_at,
          'start_payment_outbox_attempt accepts live lease and returns renewed lease token')
FROM started_outbox s JOIN claimed_outbox c USING (id);
SELECT is(attempts, 1, 'start_payment_outbox_attempt increments attempts on dispatch start')
FROM payment_outbox WHERE id = '00000000-0000-4000-8000-0000000000e3';
SELECT is(
    (SELECT started FROM start_payment_outbox_attempt(id, next_attempt_at, 5)),
    false,
    'start_payment_outbox_attempt rejects stale lease after renewal'
)
FROM claimed_outbox;
SELECT is(
    (SELECT started FROM start_payment_outbox_attempt(id, lease_expires_at, 1)),
    false,
    'start_payment_outbox_attempt enforces max_attempts cap at start'
)
FROM started_outbox;

INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000013', 'late-sent-recon', 'processing', 100);
SELECT claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000013', 'payment_confirmation', '00000000-0000-4000-8000-000000000013', 'test@example.org', 120);
UPDATE notification_log SET status = 'sent' WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000013';
INSERT INTO payment_outbox (id, order_id, event_type, status, attempts, last_error, next_attempt_at)
VALUES ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-000000000013', 'payment_receipt', 'failed', 5, 'Outbox lease expired after max attempts (delivery status unknown)', clock_timestamp() - interval '1 minute');
SELECT count(*) FROM claim_payment_outbox(10, 5);
SELECT is(status::text, 'sent', 'claim_payment_outbox reconciles unknown-delivery failed row once receipt is sent')
FROM payment_outbox WHERE id = '00000000-0000-4000-8000-0000000000e4';

-- Batch 1.5: superseded callback arriving before replacement settles + duplicate completion noop
INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000008', 'superseded-first', 'bag', 100);
INSERT INTO order_items (order_id, offer_id, quantity, unit_price, product_name, sku)
VALUES ('00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000a01', 1, 100, 'Test Phone', 'SKU-PGTAP-1');
UPDATE orders SET status = 'payment_due' WHERE id = '00000000-0000-4000-8000-000000000008';
INSERT INTO attempts VALUES ('old8', init_payment_attempt('00000000-0000-4000-8000-000000000008','paypal',100,'USD'));
INSERT INTO attempts VALUES ('new8', init_payment_attempt('00000000-0000-4000-8000-000000000008','paypal',100,'USD'));

SELECT is(
    (SELECT outcome FROM settle_payment_attempt(
        'old8', 'paypal', 'receipt-old8',
        jsonb_build_object('status','COMPLETED','id','old8','purchase_units',jsonb_build_array(
            jsonb_build_object('reference_id','00000000-0000-4000-8000-000000000008','invoice_id',
                (SELECT a.id FROM attempts a WHERE a.label = 'old8')))),
        '00000000-0000-4000-8000-000000000008')),
    'quarantined_refund_required',
    'superseded callback arriving first is quarantined'
);
SELECT ok(status = 'payment_due' AND settled_attempt_id IS NULL,
          'quarantining superseded attempt keeps unexpired order payable for replacement')
FROM orders WHERE id = '00000000-0000-4000-8000-000000000008';

SELECT is(
    (SELECT outcome FROM settle_payment_attempt(
        'new8', 'paypal', 'receipt-new8',
        jsonb_build_object('status','COMPLETED','id','new8','purchase_units',jsonb_build_array(
            jsonb_build_object('reference_id','00000000-0000-4000-8000-000000000008','invoice_id',
                (SELECT a.id FROM attempts a WHERE a.label = 'new8')))),
        '00000000-0000-4000-8000-000000000008')),
    'settled',
    'replacement attempt settles after superseded attempt was quarantined'
);

SELECT complete_payment_attempt(
    (SELECT id FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000007' AND status = 'initiated'),
    'mpesa-gw-7'
);
CREATE TEMP TABLE comp7 AS
SELECT updated_at FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000007' AND gateway_tx_id = 'mpesa-gw-7';
SELECT complete_payment_attempt(
    (SELECT id FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000007' AND gateway_tx_id = 'mpesa-gw-7'),
    'mpesa-gw-7'
);
SELECT ok(pa.gateway_tx_id = 'mpesa-gw-7' AND pa.updated_at = c.updated_at, 'duplicate completion of pending attempt is a noop preserving updated_at')
FROM payment_attempts pa, comp7 c WHERE pa.order_id = '00000000-0000-4000-8000-000000000007';

INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now, discount_id)
VALUES ('00000000-0000-4000-8000-000000000009', 'expire-discount', 'payment_due', now() - interval '35 minutes', clock_timestamp() - interval '5 minutes', 100, '00000000-0000-4000-8000-0000000000d1');
SELECT ok(expire_stale_payment_due_orders() >= 1, 'expire_stale_payment_due_orders cancels stale discounted order');
SELECT is(status::text, 'cancelled', 'stale discounted order is cancelled by batch pre-lock sweep')
FROM orders WHERE id = '00000000-0000-4000-8000-000000000009';

-- Batch 1.5B: inactive-offer A-then-B quarantine + orders.status transition guard
INSERT INTO orders (id, sid, status, amount_due_now, discount_id)
VALUES ('00000000-0000-4000-8000-000000000010', 'inactive-offer-ab', 'bag', 200, '00000000-0000-4000-8000-0000000000d1');
INSERT INTO order_items (order_id, offer_id, quantity, unit_price, product_name, sku)
VALUES ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000a01', 1, 100, 'Test Phone', 'SKU-PGTAP-1'),
       ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000a02', 1, 100, 'Test Phone', 'SKU-PGTAP-2');
UPDATE orders SET status = 'payment_due' WHERE id = '00000000-0000-4000-8000-000000000010';
UPDATE discounts SET current_uses = 3 WHERE id = '00000000-0000-4000-8000-0000000000d1';
UPDATE offers SET quantity = 4 WHERE id = '00000000-0000-4000-8000-000000000a01';
INSERT INTO attempts VALUES ('a10', init_payment_attempt('00000000-0000-4000-8000-000000000010','paypal',200,'USD'));
INSERT INTO attempts VALUES ('b10', init_payment_attempt('00000000-0000-4000-8000-000000000010','paypal',200,'USD'));
UPDATE offers SET status = 'inactive' WHERE id = '00000000-0000-4000-8000-000000000a02';

SELECT is(
    (SELECT outcome FROM settle_payment_attempt(
        'a10', 'paypal', 'receipt-a10',
        jsonb_build_object('status','COMPLETED','id','a10','purchase_units',jsonb_build_array(
            jsonb_build_object('reference_id','00000000-0000-4000-8000-000000000010','invoice_id',
                (SELECT a.id FROM attempts a WHERE a.label = 'a10')))),
        '00000000-0000-4000-8000-000000000010')),
    'quarantined_refund_required',
    'superseded A is quarantined when an offer becomes inactive'
);
SELECT ok(status = 'paid_refund_required' AND stock_restored_at IS NOT NULL AND discount_restored_at IS NOT NULL,
          'inactive-offer order closes and restores stock and discount once when A settles')
FROM orders WHERE id = '00000000-0000-4000-8000-000000000010';
SELECT is(quantity, 5, 'standard offer stock restored once after inactive-offer A quarantine')
FROM offers WHERE id = '00000000-0000-4000-8000-000000000a01';
SELECT is(current_uses, 2, 'discount use restored once after inactive-offer A quarantine')
FROM discounts WHERE id = '00000000-0000-4000-8000-0000000000d1';
SELECT is(
    (SELECT outcome FROM settle_payment_attempt(
        'b10', 'paypal', 'receipt-b10',
        jsonb_build_object('status','COMPLETED','id','b10','purchase_units',jsonb_build_array(
            jsonb_build_object('reference_id','00000000-0000-4000-8000-000000000010','invoice_id',
                (SELECT a.id FROM attempts a WHERE a.label = 'b10')))),
        '00000000-0000-4000-8000-000000000010')),
    'quarantined_refund_required',
    'later replacement B capture is also quarantined after inactive-offer order closes'
);
SELECT ok((SELECT quantity FROM offers WHERE id = '00000000-0000-4000-8000-000000000a01') = 5
          AND (SELECT current_uses FROM discounts WHERE id = '00000000-0000-4000-8000-0000000000d1') = 2,
          'later B quarantine does not double-restore stock or discount');

-- Role-level orders.status transition guard
INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000011', 'guard-sid', 'payment_due', 100),
       ('00000000-0000-4000-8000-000000000012', 'guard-sid', 'payment_due', 100);
INSERT INTO payment_attempts (order_id, method, amount, currency, status)
VALUES ('00000000-0000-4000-8000-000000000012', 'mpesa', 100, 'KES', 'pending_gateway');

SET LOCAL ROLE authenticated;
SET LOCAL "request.headers" = '{"x-store-session":"guard-sid"}';

SELECT throws_ok(
    $q$UPDATE public.orders SET status = 'fulfilled' WHERE id = '00000000-0000-4000-8000-000000000011'$q$,
    '42501', NULL,
    'authenticated role cannot set orders.status to fulfilled directly'
);
SELECT throws_ok(
    $q$UPDATE public.orders SET status = 'cancelled' WHERE id = '00000000-0000-4000-8000-000000000012'$q$,
    'P0001', NULL,
    'authenticated role cannot cancel order while gateway payment attempt is open'
);
UPDATE public.orders SET status = 'cancelled' WHERE id = '00000000-0000-4000-8000-000000000011';
SELECT is(status::text, 'cancelled', 'authenticated role can cancel payment_due order with no open attempt')
FROM public.orders WHERE id = '00000000-0000-4000-8000-000000000011';
SELECT throws_ok(
    $q$UPDATE public.orders SET status = 'payment_due' WHERE id = '00000000-0000-4000-8000-000000000011'$q$,
    '42501', NULL,
    'authenticated role cannot reopen cancelled order to payment_due'
);

RESET ROLE;

-- Batch 2 prereq: distinct init_payment_attempt SQLSTATEs
SELECT throws_ok(
    $q$SELECT init_payment_attempt('00000000-0000-4000-8000-999999999999', 'mpesa', 100, 'KES')$q$,
    'P0002', NULL,
    'init_payment_attempt raises P0002 for missing order'
);
SELECT throws_ok(
    $q$SELECT init_payment_attempt('00000000-0000-4000-8000-000000000002', 'mpesa', 100, 'KES')$q$,
    'PM003', NULL,
    'init_payment_attempt raises PM003 when order is not payment_due'
);
INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000014', 'expired-init', 'payment_due', now() - interval '40 minutes', clock_timestamp() - interval '5 minutes', 100);
SELECT throws_ok(
    $q$SELECT init_payment_attempt('00000000-0000-4000-8000-000000000014', 'mpesa', 100, 'KES')$q$,
    'PM002', NULL,
    'init_payment_attempt raises PM002 when order payment window expired'
);
SELECT throws_ok(
    $q$SELECT init_payment_attempt('00000000-0000-4000-8000-000000000007', 'mpesa', -1, 'KES')$q$,
    '22023', NULL,
    'init_payment_attempt raises 22023 for negative amount'
);
SELECT throws_ok(
    $q$SELECT init_payment_attempt('00000000-0000-4000-8000-000000000007', 'paypal', 100, 'USD')$q$,
    'PM001', NULL,
    'init_payment_attempt raises PM001 when recent M-Pesa attempt is pending'
);


-- Delayed-claim regression: expired processing lease rejects stale start and allows re-claim
UPDATE payment_outbox
SET next_attempt_at = clock_timestamp() - interval '1 second'
WHERE id = '00000000-0000-4000-8000-0000000000e3';
SELECT is(
    (SELECT started FROM start_payment_outbox_attempt(s.id, s.lease_expires_at, 5)),
    false,
    'delayed worker start_payment_outbox_attempt rejects expired processing lease'
)
FROM started_outbox s;
CREATE TEMP TABLE reclaimed_outbox AS
SELECT id, status, attempts, next_attempt_at FROM claim_payment_outbox(10, 5)
WHERE id = '00000000-0000-4000-8000-0000000000e3';
SELECT ok(status = 'processing' AND attempts = 1, 'claim_payment_outbox re-claims expired processing row without incrementing attempts')
FROM reclaimed_outbox;
SELECT ok(
    (SELECT started AND attempts = 2
     FROM start_payment_outbox_attempt(r.id, r.next_attempt_at, 5)),
    'start_payment_outbox_attempt accepts reclaimed lease and increments attempts'
)
FROM reclaimed_outbox r;

-- Uncertain pending notification_log row blocks manual resend without incrementing resend_count
UPDATE notification_log
SET status = 'pending',
    last_error = 'Email provider request timed out',
    send_lease_expires_at = clock_timestamp() - interval '1 second'
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
CREATE TEMP TABLE before_uncertain5 AS
SELECT resend_count FROM notification_log
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
SELECT is(reason, 'uncertain_pending', 'reserve_receipt_resend blocks pending row with uncertain last_error')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000005', 'test@example.org', 0, 3);
SELECT is(nl.resend_count, b.resend_count, 'uncertain_pending block does not increment resend_count')
FROM notification_log nl, before_uncertain5 b
WHERE nl.dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';

-- C8uIB: sent row with uncertain forced-resend last_error and resend_reserved_at is blocked after lease expiry
INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000015', 'sent-uncertain', 'processing', now(), now() + interval '1 hour', 100);
INSERT INTO notification_log (dedupe_key, kind, order_id, recipient, status, resend_count, last_error, resend_reserved_at, send_lease_expires_at, lease_token)
VALUES (
    'payment_confirmation:00000000-0000-4000-8000-000000000015',
    'payment_confirmation',
    '00000000-0000-4000-8000-000000000015',
    'test@example.org',
    'sent',
    1,
    'Email provider request timed out',
    clock_timestamp() - interval '5 minutes',
    clock_timestamp() - interval '3 minutes',
    gen_random_uuid()
);
SELECT is(reason, 'uncertain_pending', 'reserve_receipt_resend blocks sent row with uncertain forced-resend state')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000015', 'test@example.org', 0, 3);

-- BL5wr interleaving: two consecutive manual reserves allow only first and increment resend_count once
INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000016', 'concurrent-resend', 'processing', now(), now() + interval '1 hour', 100);
CREATE TEMP TABLE first_manual_res AS
SELECT allowed, reason, lease_token FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000016', 'test@example.org', 0, 3);
SELECT is(allowed, true, 'first manual reserve succeeds') FROM first_manual_res;
SELECT is(reason, 'in_progress', 'second manual reserve while lease active returns in_progress')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000016', 'test@example.org', 0, 3);
SELECT is(resend_count, 1, 'second blocked reserve does not increment resend_count')
FROM notification_log
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000016';

-- BL5wr interleaving: stale lease_token fenced update leaves newer owner untouched
UPDATE notification_log
SET status = 'failed', lease_token = NULL
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000016'
  AND lease_token = gen_random_uuid();
SELECT ok(
    (SELECT status = 'pending' AND lease_token = f.lease_token
     FROM notification_log nl, first_manual_res f
     WHERE nl.dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000016'),
    'stale lease_token update leaves active owner row untouched'
);

-- BL5wr: definitive_rejection: on sent row does not trigger uncertain_pending, whereas pre-dispatch marker does
INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000017', 'sent-definitive', 'processing', now(), now() + interval '1 hour', 100),
       ('00000000-0000-4000-8000-000000000018', 'sent-predispatch', 'processing', now(), now() + interval '1 hour', 100);
INSERT INTO notification_log (dedupe_key, kind, order_id, recipient, status, resend_count, last_error, resend_reserved_at, send_lease_expires_at, lease_token)
VALUES (
    'payment_confirmation:00000000-0000-4000-8000-000000000017',
    'payment_confirmation',
    '00000000-0000-4000-8000-000000000017',
    'test@example.org',
    'sent',
    1,
    'definitive_rejection: 422 Unprocessable Entity',
    clock_timestamp() - interval '5 minutes',
    clock_timestamp() - interval '3 minutes',
    NULL
), (
    'payment_confirmation:00000000-0000-4000-8000-000000000018',
    'payment_confirmation',
    '00000000-0000-4000-8000-000000000018',
    'test@example.org',
    'sent',
    1,
    'Email dispatch in progress',
    clock_timestamp() - interval '5 minutes',
    clock_timestamp() - interval '3 minutes',
    gen_random_uuid()
);
SELECT is(reason, 'reserved', 'definitive_rejection on sent row does not block subsequent manual resend')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000017', 'test@example.org', 0, 3);
SELECT is(reason, 'uncertain_pending', 'pre-dispatch marker on expired sent resend blocks subsequent manual resend')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000018', 'test@example.org', 0, 3);

-- complete_payment_attempt clears dispatch_in_progress reconciliation flags while preserving reconciliation_required-only payloads
INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now)
VALUES
    ('00000000-0000-4000-8000-000000000019', 'dispatch-clear', 'payment_due', now(), now() + interval '30 minutes', 100),
    ('00000000-0000-4000-8000-000000000020', 'reconcile-keep', 'payment_due', now(), now() + interval '30 minutes', 100);

WITH a19 AS (
    SELECT init_payment_attempt('00000000-0000-4000-8000-000000000019', 'mpesa', 100, 'KES') AS id
)
UPDATE payment_attempts
SET raw_payload = '{"reconciliation_required": true, "dispatch_in_progress": true}'::jsonb
WHERE id = (SELECT id FROM a19);

SELECT complete_payment_attempt(
    (SELECT id FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000019' AND status = 'initiated'),
    'mpesa-gw-19'
);

SELECT ok(
    raw_payload IS NULL,
    'complete_payment_attempt clears dispatch_in_progress and reconciliation_required on normal completion'
)
FROM payment_attempts
WHERE order_id = '00000000-0000-4000-8000-000000000019' AND gateway_tx_id = 'mpesa-gw-19';

WITH a20 AS (
    SELECT init_payment_attempt('00000000-0000-4000-8000-000000000020', 'mpesa', 100, 'KES') AS id
)
UPDATE payment_attempts
SET raw_payload = '{"reconciliation_required": true}'::jsonb
WHERE id = (SELECT id FROM a20);

SELECT complete_payment_attempt(
    (SELECT id FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000020' AND status = 'initiated'),
    'mpesa-gw-20'
);

SELECT ok(
    COALESCE((raw_payload->>'reconciliation_required')::boolean, false) IS TRUE,
    'complete_payment_attempt preserves raw_payload when only reconciliation_required is set'
)
FROM payment_attempts
WHERE order_id = '00000000-0000-4000-8000-000000000020' AND gateway_tx_id = 'mpesa-gw-20';

SELECT * FROM finish();
ROLLBACK;
