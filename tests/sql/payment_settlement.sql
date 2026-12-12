-- Run with psql -v ON_ERROR_STOP=1 against a disposable migrated database.
BEGIN;
DO $$
DECLARE
    v_brand_id uuid;
    v_product_id uuid;
    v_variant_id uuid;
    v_offer_id uuid;
    o uuid;
    first_attempt uuid;
    active_attempt uuid;
    settled_paypal_attempt uuid;
    result record;
    claim public.payment_outbox;
    started record;
BEGIN
    INSERT INTO public.brands (name, slug) VALUES ('SQL Test Brand', 'sql-test-brand') RETURNING id INTO v_brand_id;
    INSERT INTO public.products (brand_id, name, slug) VALUES (v_brand_id, 'SQL Test Phone', 'sql-test-phone') RETURNING id INTO v_product_id;
    INSERT INTO public.product_variants (product_id, name, slug) VALUES (v_product_id, 'SQL Test Variant', 'sql-test-variant') RETURNING id INTO v_variant_id;
    INSERT INTO public.offers (sku, variant_id, landed_cost, list_price, sale_price, quantity, offer_type, status)
    VALUES ('SKU-SQL-TEST', v_variant_id, 50, 100, 100, 10, 'standard', 'active')
    RETURNING id INTO v_offer_id;

    INSERT INTO public.orders (sid, status, amount_due_now) VALUES ('payment-regression', 'payment_due', 100) RETURNING id INTO o;
    INSERT INTO public.order_items (order_id, offer_id, quantity, unit_price, product_name, sku)
    VALUES (o, v_offer_id, 1, 100, 'SQL Test Phone', 'SKU-SQL-TEST');

    first_attempt := public.init_payment_attempt(o, 'mpesa', 100, 'KES');
    BEGIN
        PERFORM public.init_payment_attempt(o, 'paypal', 1, 'USD');
        RAISE EXCEPTION 'Live initiated M-Pesa attempt should block PayPal';
    EXCEPTION WHEN SQLSTATE 'PM001' THEN NULL;
    END;
    BEGIN
        PERFORM public.init_payment_attempt(o, 'mpesa', 100, 'KES');
        RAISE EXCEPTION 'Live initiated M-Pesa attempt should block concurrent M-Pesa';
    EXCEPTION WHEN SQLSTATE 'PM001' THEN NULL;
    END;
    ALTER TABLE public.payment_attempts DISABLE TRIGGER update_payment_attempts_updated_at;
    UPDATE public.payment_attempts SET updated_at = now() - interval '3 minutes' WHERE id = first_attempt;
    ALTER TABLE public.payment_attempts ENABLE TRIGGER update_payment_attempts_updated_at;
    active_attempt := public.init_payment_attempt(o, 'paypal', 1, 'USD');
    PERFORM public.complete_payment_attempt(first_attempt, 'ws_CO_regression');
    ASSERT (SELECT status = 'superseded' FROM public.payment_attempts WHERE id = first_attempt);
    PERFORM public.complete_payment_attempt(active_attempt, 'PP-ACTIVE');

    BEGIN
        PERFORM public.settle_payment_attempt('PP-OTHER','paypal',NULL,NULL,o);
        RAISE EXCEPTION 'Uncorrelated callback should have been rejected';
    EXCEPTION WHEN no_data_found THEN NULL;
    END;

    settled_paypal_attempt := public.init_payment_attempt(o, 'paypal', 1, 'USD');
    SELECT * INTO result FROM public.settle_payment_attempt('PP-OTHER','paypal','CAP-1',
        jsonb_build_object('id','PP-OTHER','status','COMPLETED','purchase_units',jsonb_build_array(jsonb_build_object('reference_id',o,'invoice_id',settled_paypal_attempt))),o);
    ASSERT result.outcome = 'settled';
    ASSERT result.settled_attempt_id = settled_paypal_attempt;
    ASSERT (SELECT gateway_tx_id = 'PP-ACTIVE' FROM public.payment_attempts WHERE id = active_attempt);
    SELECT * INTO result FROM public.settle_payment_attempt('PP-OTHER','paypal');
    ASSERT result.outcome = 'already_settled';

    UPDATE public.orders SET status = 'fulfilled' WHERE id = o;
    SELECT * INTO result FROM public.settle_payment_attempt('ws_CO_regression','mpesa');
    ASSERT result.outcome = 'quarantined_refund_required' AND result.order_status = 'fulfilled';
    ASSERT (SELECT settled_attempt_id <> first_attempt FROM public.orders WHERE id = o);
    PERFORM public.settle_payment_attempt('ws_CO_regression','mpesa');
    ASSERT (SELECT count(*) = 2 FROM public.payment_outbox WHERE order_id = o);

    SELECT * INTO claim FROM public.claim_payment_outbox(100) WHERE order_id = o LIMIT 1;
    ASSERT claim.attempts = 0;
    SELECT * INTO started FROM public.start_payment_outbox_attempt(claim.id, claim.next_attempt_at, 5);
    ASSERT started.started AND started.attempts = 1;
    ASSERT NOT EXISTS (SELECT FROM public.claim_payment_outbox(100) WHERE id = claim.id);
    UPDATE public.payment_outbox SET next_attempt_at = now() WHERE id = claim.id;
    SELECT * INTO claim FROM public.claim_payment_outbox(100) WHERE id = claim.id;
    ASSERT claim.attempts = 1;
    SELECT * INTO started FROM public.start_payment_outbox_attempt(claim.id, claim.next_attempt_at, 5);
    ASSERT started.started AND started.attempts = 2;

    INSERT INTO public.orders (sid, status, amount_due_now) VALUES ('payment-other-method', 'payment_due', 100) RETURNING id INTO o;
    INSERT INTO public.order_items (order_id, offer_id, quantity, unit_price, product_name, sku)
    VALUES (o, v_offer_id, 1, 100, 'SQL Test Phone', 'SKU-SQL-TEST');

    first_attempt := public.init_payment_attempt(o, 'mpesa', 100, 'KES');
    ALTER TABLE public.payment_attempts DISABLE TRIGGER update_payment_attempts_updated_at;
    UPDATE public.payment_attempts SET updated_at = now() - interval '3 minutes' WHERE id = first_attempt;
    ALTER TABLE public.payment_attempts ENABLE TRIGGER update_payment_attempts_updated_at;
    active_attempt := public.init_payment_attempt(o, 'paypal', 1, 'USD');
    SELECT * INTO result FROM public.settle_payment_attempt('PP-COMPLETED','paypal','CAP-2',
        jsonb_build_object('event_type','PAYMENT.CAPTURE.COMPLETED','resource',jsonb_build_object(
            'id','CAP-2','custom_id',o,'invoice_id',active_attempt,'supplementary_data',jsonb_build_object('related_ids',jsonb_build_object('order_id','PP-COMPLETED')))),o);
    ASSERT result.outcome = 'settled' AND result.settled_attempt_id = active_attempt;
    ASSERT (SELECT method = 'mpesa' AND gateway_tx_id IS NULL FROM public.payment_attempts WHERE id = first_attempt);
END;
$$;
ROLLBACK;
