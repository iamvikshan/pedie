import { join } from "node:path"
import { expect, test } from "bun:test"
import postgres from "postgres"

const migrationsDir = join(import.meta.dir, "../supabase/migrations")
const databaseUrl = process.env.PEDIE_TEST_DATABASE_URL

type TxSql = postgres.TransactionSql<Record<string, unknown>>

async function assertColumnDenied(tx: TxSql, col: string) {
  await tx.unsafe("SAVEPOINT deny_offer_col")
  let deniedCode: string | undefined
  try {
    await tx.unsafe(`SELECT ${col} FROM public.offers LIMIT 1`)
  } catch (err) {
    // INTENTIONAL: expecting Postgres 42501 insufficient_privilege on restricted column
    console.warn({
      error: String(err),
      context: {
        function: "assertColumnDenied",
        input_summary: { col },
        condition: "expected column denial",
      },
    })
    deniedCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : undefined
  } finally {
    await tx.unsafe("ROLLBACK TO SAVEPOINT deny_offer_col")
    await tx.unsafe("RELEASE SAVEPOINT deny_offer_col")
  }
  expect(deniedCode).toBe("42501")
}

async function assertViewAndRpcCounts(tx: TxSql) {
  const counts = await tx.unsafe(`SELECT
      (SELECT count(*)::int FROM public.get_related_offer_cards('test-offer-regression',null,null)) AS null_limit,
      (SELECT count(*)::int FROM public.get_related_offer_cards('test-offer-regression',null,100)) AS capped,
      (SELECT count(*)::int FROM public.get_related_offer_cards('test-offer-regression',null,0)) AS zero_limit,
      (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug like 'test-offer-regression-%' AND source IS NOT NULL) AS exposed_sources,
      (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug='test-offer-regression-1') AS distinct_types,
      (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug='test-offer-regression-1' AND offer_type='offsite' AND source_url like 'https://wa.me/254700000000?text=%' AND source_url like '%test-offer-regression-1%') AS whatsapp_destinations,
      (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug='test-offer-regression-1' AND offer_type='standard' AND can_purchase = true AND availability_label = '2 in stock') AS standard_purchasable,
      (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug='test-offer-regression-1' AND offer_type='offsite' AND can_purchase = false AND availability_label IS NULL) AS offsite_unpurchasable`)

  expect({ ...counts[0] }).toEqual({
    null_limit: 4,
    capped: 24,
    zero_limit: 1,
    exposed_sources: 0,
    distinct_types: 2,
    whatsapp_destinations: 1,
    standard_purchasable: 1,
    offsite_unpurchasable: 1,
  })
}

async function assertPdpContract(tx: TxSql): Promise<{
  standardOfferId: string | undefined
  offsiteOfferId: string | undefined
}> {
  const pdpRows = await tx.unsafe(
    `SELECT public.get_pdp_data('test-offer-regression-1') AS pdp`,
  )
  const pdp = pdpRows[0]?.pdp as
    | {
        variants?: Array<{
          offers?: Array<{
            offer_id?: string
            offer_type?: string
            source?: string | null
            source_url?: string | null
            cta?: { kind?: string; url?: string | null }
          }>
        }>
      }
    | undefined
  expect(Array.isArray(pdp?.variants)).toBe(true)
  const offers = (pdp?.variants ?? []).flatMap(v => v.offers ?? [])
  const stdOffer = offers.find(o => o.offer_type === "standard")
  expect(stdOffer).toBeDefined()
  expect(stdOffer?.source ?? null).toBeNull()
  expect(stdOffer?.source_url ?? null).toBeNull()
  expect("landed_cost" in (stdOffer ?? {})).toBe(false)

  const offOffer = offers.find(o => o.offer_type === "offsite")
  expect(offOffer).toBeDefined()
  expect(offOffer?.cta?.url ?? "").toStartWith(
    "https://wa.me/254700000000?text=",
  )
  return {
    standardOfferId: stdOffer?.offer_id,
    offsiteOfferId: offOffer?.offer_id,
  }
}

async function assertSiblingContract(tx: TxSql, offerId: string | undefined) {
  const siblingRows = await tx.unsafe(
    `SELECT public.get_offer_siblings($1::uuid) AS siblings`,
    [offerId],
  )
  const siblings = siblingRows[0]?.siblings as { units?: unknown[] } | undefined
  expect(Array.isArray(siblings?.units)).toBe(true)
  expect((siblings?.units ?? []).length).toBeGreaterThan(0)
  const siblingsText = JSON.stringify(siblings ?? {})
  expect(siblingsText).not.toContain("PRIVATE SUPPLIER")
  expect(siblingsText).not.toContain("supplier.invalid")
  expect(siblingsText).not.toContain("landed_cost")
}

async function assertExpectRpcRejected(
  tx: TxSql,
  label: string,
  query: string,
  params: unknown[],
) {
  await tx.unsafe("SAVEPOINT bag_rpc_guard")
  let rejected = false
  try {
    await tx.unsafe(query, params as never[])
  } catch (err) {
    // INTENTIONAL: verifying bag RPC rejects invalid/offsite offer or quantity
    console.warn({
      error: String(err),
      context: {
        function: "assertExpectRpcRejected",
        input_summary: { label },
        condition: "expected bag rpc rejection",
      },
    })
    rejected = true
  } finally {
    await tx.unsafe("ROLLBACK TO SAVEPOINT bag_rpc_guard")
    await tx.unsafe("RELEASE SAVEPOINT bag_rpc_guard")
  }
  expect(rejected).toBe(true)
}

async function assertBagRpcGuards(
  tx: TxSql,
  standardOfferId: string | undefined,
  offsiteOfferId: string | undefined,
) {
  await assertExpectRpcRejected(
    tx,
    "missing_offer",
    "SELECT public.add_offer_to_bag('00000000-0000-4000-8000-000000000000'::uuid, 1, null, 'test-session')",
    [],
  )
  await assertExpectRpcRejected(
    tx,
    "offsite_offer",
    "SELECT public.add_offer_to_bag($1::uuid, 1, null, 'test-session')",
    [offsiteOfferId],
  )
  await assertExpectRpcRejected(
    tx,
    "non_positive_qty",
    "SELECT public.add_to_bag('00000000-0000-4000-8000-000000000000'::uuid, $1::uuid, 0, 'test-session')",
    [standardOfferId],
  )
  const added = await tx.unsafe(
    "SELECT public.add_offer_to_bag($1::uuid, 1, null, 'test-session') AS res",
    [standardOfferId],
  )
  const res = added[0]?.res as
    | { order_id?: string; bag_type?: string }
    | undefined
  expect(res?.bag_type).toBe("standard")
  expect(typeof res?.order_id).toBe("string")
}

async function assertRoleContracts(tx: TxSql, role: string) {
  await tx.unsafe(`SET LOCAL ROLE ${role}`)
  let failed = false
  try {
    await assertViewAndRpcCounts(tx)
    for (const col of ["source", "source_url", "landed_cost"]) {
      await assertColumnDenied(tx, col)
    }
    const { standardOfferId, offsiteOfferId } = await assertPdpContract(tx)
    await assertSiblingContract(tx, standardOfferId)
    await assertBagRpcGuards(tx, standardOfferId, offsiteOfferId)
  } catch (err) {
    failed = true
    throw err
  } finally {
    try {
      await tx.unsafe("RESET ROLE")
    } catch (resetErr) {
      // INTENTIONAL: preserve original contract failure if transaction aborted
      console.warn({
        error: String(resetErr),
        context: {
          function: "assertRoleContracts",
          input_summary: { role },
          condition: "reset role failed after query error",
        },
      })
      if (!failed) throw resetErr
    }
  }
}

test.skipIf(!databaseUrl)(
  "offer migrations accept populated catalogs and preserve public contracts",
  async () => {
    if (
      !databaseUrl ||
      !["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname)
    ) {
      throw new Error(
        "Database regressions require a disposable local database",
      )
    }
    const sql = postgres(databaseUrl, { max: 1 })
    try {
      await sql.begin(async tx => {
        await tx.unsafe(`
        DO $$ DECLARE b uuid; c uuid; p uuid; v uuid; i integer; BEGIN
          INSERT INTO public.color_dictionary(name,hex_code,family) VALUES ('Blue','#0000FF','blue') ON CONFLICT DO NOTHING;
          INSERT INTO public.brands(name,slug) VALUES ('Regression','test-offer-regression') RETURNING id INTO b;
          INSERT INTO public.categories(name,slug) VALUES ('Regression','test-offer-regression') RETURNING id INTO c;
          INSERT INTO public.store_config(key,value) VALUES ('whatsapp_number','254700000000') ON CONFLICT(key) DO UPDATE SET value=excluded.value;
          FOR i IN 1..27 LOOP
            INSERT INTO public.products(brand_id,name,slug) VALUES (b,'Regression '||i,'test-offer-regression-'||i) RETURNING id INTO p;
            INSERT INTO public.product_categories(product_id,category_id,is_primary) VALUES(p,c,true);
            INSERT INTO public.product_variants(product_id,name,slug,storage,color) VALUES(p,'Regression','test-offer-regression-'||i,'128GB','Blue') RETURNING id INTO v;
            INSERT INTO public.offers(variant_id,sku,list_price,sale_price,landed_cost,quantity,source,source_url)
              VALUES(v,'test-offer-regression-'||i,1000,900,500,2,'PRIVATE SUPPLIER','https://supplier.invalid/private');
          END LOOP;
        END $$;
        DROP FUNCTION public.get_related_offer_cards(text,text,integer);
        DROP VIEW public.vw_sitemap_products;
      `)
        await tx.unsafe(
          await Bun.file(
            join(
              migrationsDir,
              "20260806034044_finish_the_rename_and_add_sitemap_view.sql",
            ),
          ).text(),
        )
        await tx.unsafe(`
          INSERT INTO public.offers(variant_id,sku,list_price,sale_price,landed_cost,quantity,offer_type)
          SELECT v.id, 'test-offer-regression-offsite',1000,900,500,0,'offsite'
          FROM public.product_variants v JOIN public.products p ON p.id=v.product_id
          WHERE p.slug='test-offer-regression-1';
        `)
        const migrations = [
          ...new Bun.Glob("*_public_offer_destinations.sql").scanSync(
            migrationsDir,
          ),
        ]
        for (const migration of migrations) {
          await tx.unsafe(await Bun.file(join(migrationsDir, migration)).text())
        }
        for (const role of ["anon", "authenticated"]) {
          await assertRoleContracts(tx, role)
        }
        // Throwing rolls back fixtures and DDL after all assertions have run.
        throw new Error("ROLLBACK_REGRESSION")
      })
    } catch (error) {
      if (!(error instanceof Error) || error.message !== "ROLLBACK_REGRESSION")
        throw error
    } finally {
      await sql.end()
    }
  },
)
