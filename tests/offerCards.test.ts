import { join } from "node:path"
import { expect, test } from "bun:test"
import postgres from "postgres"

const migrationsDir = join(import.meta.dir, "../supabase/migrations")
const databaseUrl = process.env.PEDIE_TEST_DATABASE_URL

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
        for (const migration of migrations)
          await tx.unsafe(await Bun.file(join(migrationsDir, migration)).text())
        for (const role of ["anon", "authenticated"]) {
          await tx.unsafe(`SET LOCAL ROLE ${role}`)
          const counts = await tx.unsafe(`SELECT
          (SELECT count(*)::int FROM public.get_related_offer_cards('test-offer-regression',null,null)) AS null_limit,
          (SELECT count(*)::int FROM public.get_related_offer_cards('test-offer-regression',null,100)) AS capped,
          (SELECT count(*)::int FROM public.get_related_offer_cards('test-offer-regression',null,0)) AS zero_limit,
          (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug like 'test-offer-regression-%' AND source IS NOT NULL) AS exposed_sources,
          (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug='test-offer-regression-1') AS distinct_types,
          (SELECT count(*)::int FROM public.vw_offer_cards WHERE product_slug='test-offer-regression-1' AND offer_type='offsite' AND source_url like 'https://wa.me/254700000000?text=%' AND source_url like '%test-offer-regression-1%') AS whatsapp_destinations`)

          expect({ ...counts[0] }).toEqual({
            null_limit: 1,
            capped: 24,
            zero_limit: 1,
            exposed_sources: 0,
            distinct_types: 2,
            whatsapp_destinations: 1,
          })
          await tx.unsafe("RESET ROLE")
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
