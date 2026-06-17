-- ============================================================================
-- Patches calculate_listing_financials pure math helper with safety limits for small inputs.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.calculate_listing_financials(
  p_retail numeric,
  p_sale numeric,
  p_landed numeric,
  p_msrp numeric
)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
  v_retail numeric := p_retail;
  v_sale numeric := p_sale;
  v_checkout numeric;
  v_discount_pct integer := 0;
  v_save_w_pedie_pct integer := 0;
  v_gross_margin_pct numeric := 0;
  v_is_sale boolean := FALSE;
BEGIN
  -- 3.1 Automate .99 psychological pricing rounding with threshold checks ensuring values < 100 remain unrounded and non-negative
  IF v_retail IS NOT NULL THEN
      IF v_retail >= 100 THEN
          v_retail := ROUND(v_retail / 100.0) * 100 - 1;
      END IF;
  END IF;
  
  IF v_sale IS NOT NULL AND v_sale > 0 THEN
      IF v_sale >= 100 THEN
          v_sale := ROUND(v_sale / 100.0) * 100 - 1;
      ELSE
          v_sale := v_sale; -- Preserve original cheap sale price
      END IF;
  END IF;

  -- 3.2 Compute checkout_price
  IF v_sale IS NOT NULL AND v_sale > 0 THEN
      v_checkout := v_sale;
      v_discount_pct := CASE 
                          WHEN v_retail > 0 THEN ROUND(((v_retail - v_sale)::numeric / v_retail) * 100)
                          ELSE 0 
                        END;
      v_is_sale := TRUE;
  ELSE
      v_checkout := v_retail;
      v_discount_pct := 0;
      v_is_sale := FALSE;
  END IF;

  -- 3.3 Compute Market Savings (MSRP vs checkout_price)
  IF p_msrp IS NOT NULL AND p_msrp > v_checkout THEN
      v_save_w_pedie_pct := CASE 
                              WHEN p_msrp > 0 THEN ROUND(((p_msrp - v_checkout)::numeric / p_msrp) * 100)
                              ELSE 0 
                            END;
  ELSE
      v_save_w_pedie_pct := 0;
  END IF;

  -- 3.4 Compute gross_margin_pct natively
  IF v_checkout IS NOT NULL AND v_checkout > 0 AND p_landed IS NOT NULL THEN
      v_gross_margin_pct := ((v_checkout - p_landed) / v_checkout) * 100;
  ELSE
      v_gross_margin_pct := 0;
  END IF;

  RETURN jsonb_build_object(
    'retail_price', v_retail,
    'sale_price', v_sale,
    'checkout_price', v_checkout,
    'discount_pct', v_discount_pct,
    'save_w_pedie_pct', v_save_w_pedie_pct,
    'gross_margin_pct', v_gross_margin_pct,
    'is_sale', v_is_sale
  );
END;
$function$;
