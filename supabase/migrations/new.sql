-- Step 1: Calculate the undeniable math
IF sale_price_kes < price_kes THEN
    effective_price_kes = sale_price_kes;
    discount_pct = ROUND(((price_kes - sale_price_kes) / price_kes) * 100);
    is_sale = true;
ELSE
    effective_price_kes = price_kes;
    discount_pct = 0;
    is_sale = false;
END IF;

-- Calculate save_w_pedie_pct
IF local_price_kes > effective_price_kes THEN
    save_w_pedie_pct = ROUND(((local_price_kes - effective_price_kes) / local_price_kes) * 100);
ELSE
    save_w_pedie_pct = 0;
END IF;

-- Step 2: Apply the Rules Engine
IF featured_override IS NOT NULL THEN
    -- Admin has spoken! Force the featured_deal to match the override.
    featured_deal = featured_override;
ELSE
    -- Let the math decide: 5% Pedie discount earns a Flash Sale badge.
    IF discount_pct >= 5 THEN
        featured_deal = true;
    ELSE
        featured_deal = false;
    END IF;
END IF;