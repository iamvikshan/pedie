import { expect, test } from "bun:test"
import postgres from "postgres"

const databaseUrl = process.env.PEDIE_TEST_DATABASE_URL

type TxSql = postgres.TransactionSql<Record<string, unknown>>

async function assertColumnDenied(tx: TxSql, col: string) {
  await tx.unsafe("SAVEPOINT deny_offer_col")
  let denied = false
  try {
    await tx.unsafe(`SELECT ${col} FROM public.offers LIMIT 1`)
  } catch (err) {
    // INTENTIONAL: expecting Postgres privilege denial for restricted column
    console.warn({
      error: String(err),
      context: {
        function: "assertColumnDenied",
        input_summary: { col },
        condition: "expected column denial",
      },
    })
    denied = true
  } finally {
    await tx.unsafe("ROLLBACK TO SAVEPOINT deny_offer_col")
    await tx.unsafe("RELEASE SAVEPOINT deny_offer_col")
  }
  expect(denied).toBe(true)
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

async function assertPdpContract(tx: TxSql): Promise<string | undefined> {
  const pdpRows = await tx.unsafe(
    `SELECT public.get_pdp_data('test-offer-regression-1') AS pdp`,
  )
  const pdp = pdpRows[0]?.pdp as
    | {
        offers?: Array<{
          id?: string
          offer_type?: string
          source?: string | null
          source_url?: string | null
        }>
      }
    | undefined
  expect(Array.isArray(pdp?.offers)).toBe(true)
  const offers = pdp?.offers ?? []
  const stdOffer = offers.find(o => o.offer_type === "standard")
  expect(stdOffer).toBeDefined()
  expect(stdOffer?.source ?? null).toBeNull()
  expect(stdOffer?.source_url ?? null).toBeNull()
  expect("landed_cost" in (stdOffer ?? {})).toBe(false)

  const offOffer = offers.find(o => o.offer_type === "offsite")
  expect(offOffer?.source_url ?? "").toStartWith(
    "https://wa.me/254700000000?text=",
  )
  return stdOffer?.id
}

async function assertSiblingContract(tx: TxSql, offerId: string | undefined) {
  const siblingRows = await tx.unsafe(
    `SELECT public.get_offer_siblings($1::uuid) AS siblings`,
    [offerId],
  )
  const siblingsText = JSON.stringify(siblingRows[0]?.siblings ?? {})
  expect(siblingsText).not.toContain("PRIVATE SUPPLIER")
  expect(siblingsText).not.toContain("supplier.invalid")
  expect(siblingsText).not.toContain("landed_cost")
}

async function assertRoleContracts(tx: TxSql, role: string) {
  await tx.unsafe(`SET LOCAL ROLE ${role}`)
  try {
    await assertViewAndRpcCounts(tx)
    for (const col of ["source", "source_url", "landed_cost"]) {
      await assertColumnDenied(tx, col)
    }
    const stdOfferId = await assertPdpContract(tx)
    await assertSiblingContract(tx, stdOfferId)
  } finally {
    await tx.unsafe("RESET ROLE")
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
            `${import.meta.dir}/20260806034044_finish_the_rename_and_add_sitemap_view.sql`,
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
            import.meta.dir,
          ),
        ]
        for (const migration of migrations) {
          await tx.unsafe(
            await Bun.file(`${import.meta.dir}/${migration}`).text(),
          )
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
