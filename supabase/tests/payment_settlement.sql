BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(36);

INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000001', 'receipt-test', 'payment_due', 100),
       ('00000000-0000-4000-8000-000000000002', 'paypal-test', 'payment_due', 100);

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
                 '22023',NULL,'legacy initiation rejects the expired order');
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
                 '22023', 'An M-Pesa payment is already in progress for order 00000000-0000-4000-8000-000000000007',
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

SELECT ok(claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000006', 'payment_confirmation', '00000000-0000-4000-8000-000000000006', 'test@example.org', 120),
          'automatic outbox claim acquires notification_log lease');
SELECT is(reason, 'in_progress', 'reserve_receipt_resend returns in_progress while automatic send lease is active')
FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000006', 'test@example.org', 60, 3);
SELECT is(
    claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000006', 'payment_confirmation', '00000000-0000-4000-8000-000000000006', 'test@example.org', 120),
    false,
    'duplicate automatic claim is refused while lease is live'
);
UPDATE notification_log SET send_lease_expires_at = clock_timestamp() - interval '1 second'
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000006';
SELECT ok(
    claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000006', 'payment_confirmation', '00000000-0000-4000-8000-000000000006', 'test@example.org', 120),
    'expired lease allows takeover claim'
);

CREATE TEMP TABLE reservation5 AS
SELECT reservation_token FROM reserve_receipt_resend('00000000-0000-4000-8000-000000000005', 'test@example.org', 60, 3);
UPDATE notification_log SET send_lease_expires_at = clock_timestamp() - interval '1 second'
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
SELECT ok(
    claim_notification_send('payment_confirmation:00000000-0000-4000-8000-000000000005', 'payment_confirmation', '00000000-0000-4000-8000-000000000005', 'test@example.org', 120),
    'expired manual reservation allows automatic takeover claim'
);
CREATE TEMP TABLE claim5 AS
SELECT last_attempt_at, send_lease_expires_at
FROM notification_log
WHERE dedupe_key = 'payment_confirmation:00000000-0000-4000-8000-000000000005';
SELECT release_receipt_resend('00000000-0000-4000-8000-000000000005', reservation_token) FROM reservation5;
SELECT ok(
    nl.last_attempt_at = c.last_attempt_at AND nl.send_lease_expires_at = c.send_lease_expires_at,
    'old reservation release preserves newer claim timestamp and lease'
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
    start_payment_outbox_attempt(id, next_attempt_at - interval '1 second'),
    false,
    'start_payment_outbox_attempt rejects mismatched lease'
)
FROM claimed_outbox;
SELECT is(
    start_payment_outbox_attempt(id, next_attempt_at),
    true,
    'start_payment_outbox_attempt accepts matching live lease'
)
FROM claimed_outbox;
SELECT is(attempts, 1, 'start_payment_outbox_attempt increments attempts on dispatch start')
FROM payment_outbox WHERE id = '00000000-0000-4000-8000-0000000000e3';
SELECT is(
    start_payment_outbox_attempt(id, next_attempt_at),
    false,
    'start_payment_outbox_attempt rejects stale lease after renewal'
)
FROM claimed_outbox;

-- Batch 1.5: superseded callback arriving before replacement settles + duplicate completion noop
INSERT INTO orders (id, sid, status, amount_due_now)
VALUES ('00000000-0000-4000-8000-000000000008', 'superseded-first', 'payment_due', 100);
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
SELECT complete_payment_attempt(
    (SELECT id FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000007' AND gateway_tx_id = 'mpesa-gw-7'),
    'mpesa-gw-7'
);
SELECT is(gateway_tx_id, 'mpesa-gw-7', 'duplicate completion of pending attempt is a noop')
FROM payment_attempts WHERE order_id = '00000000-0000-4000-8000-000000000007';

INSERT INTO orders (id, sid, status, created_at, expires_at, amount_due_now, discount_id)
VALUES ('00000000-0000-4000-8000-000000000009', 'expire-discount', 'payment_due', now() - interval '35 minutes', clock_timestamp() - interval '5 minutes', 100, '00000000-0000-4000-8000-0000000000d1');
SELECT ok(expire_stale_payment_due_orders() >= 1, 'expire_stale_payment_due_orders cancels stale discounted order');
SELECT is(status::text, 'cancelled', 'stale discounted order is cancelled by batch pre-lock sweep')
FROM orders WHERE id = '00000000-0000-4000-8000-000000000009';

SELECT * FROM finish();
ROLLBACK;
