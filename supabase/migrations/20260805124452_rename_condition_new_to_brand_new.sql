-- Renames the `new` condition grade to `brand new`.
--
-- WHY A RENAME AND NOT AN ALIAS: the offer card carries exactly one badge, and
-- when an offer is not in a collection that badge is its condition grade. A
-- merchandising badge reading "New" (in a New Arrivals collection) and a grade
-- badge reading "new" are different claims wearing one word — one says "we are
-- promoting this", the other says "this device is unused". Mapping them apart at
-- display time would put the distinction in the client, and a client that
-- translates a value is a client that can disagree with another client. Pedie
-- has three (web, Flutter, WhatsApp), so the rename happens once, here.
--
-- Enum labels keep their OID across a rename, so stored view definitions — which
-- hold parsed Const nodes referencing that OID, not the text — keep working
-- untouched. `vw_product_seo_jsonld` maps this grade to schema.org
-- `NewCondition` and needs no change for that reason.
--
-- Functions are the exception: a `LANGUAGE sql` body is stored as TEXT and
-- re-parsed on call, so `'new'::condition_grade` inside `condition_rank` would
-- start failing the moment the label is gone. It is recreated below.

alter type public.condition_grade rename value 'new' to 'brand new';

-- Recreated verbatim except for the renamed label. This is the quality ladder
-- the PDP orders siblings by; it is NOT alphabetical, which is why it exists.
create or replace function public.condition_rank(p_condition public.condition_grade)
returns integer
language sql
immutable
parallel safe
as $function$
    SELECT CASE p_condition
        WHEN 'brand new'::public.condition_grade THEN 0
        WHEN 'premium'::public.condition_grade   THEN 1
        WHEN 'excellent'::public.condition_grade THEN 2
        WHEN 'good'::public.condition_grade      THEN 3
        WHEN 'acceptable'::public.condition_grade THEN 4
        WHEN 'for_parts'::public.condition_grade THEN 5
    END;
$function$;
