import { expect, test } from "bun:test"
import postgres from "postgres"

const migrationsDir = `${import.meta.dir}/../supabase/migrations`
const databaseUrl = process.env.PEDIE_TEST_DATABASE_URL

test.skipIf(!databaseUrl)(
  "checkout_bag reprices items from off.sale_price, advances bag to payment_due, and raises custom ERRCODEs",
  async () => {
    if (!databaseUrl) throw new Error("PEDIE_TEST_DATABASE_URL is required")
    const sql = postgres(databaseUrl)
    try {
      await sql.begin(async tx => {
        await tx.unsafe(
          await Bun.file(
            `${migrationsDir}/20261203120000_checkout_bag_errcodes.sql`,
          ).text(),
        )

        const sid = "test-checkout-bag-regression"
        const [fixture] = await tx.unsafe<
          { order_id: string; expected_price: string }[]
        >(
          `WITH b AS (
             INSERT INTO public.brands(name, slug)
             VALUES ('Checkout Brand', 'checkout-brand-reg')
             RETURNING id
           ),
           c AS (
             INSERT INTO public.categories(name, slug)
             VALUES ('Checkout Cat', 'checkout-cat-reg')
             RETURNING id
           ),
           p AS (
             INSERT INTO public.products(name, slug, brand_id, category_id)
             SELECT 'Checkout Product', 'checkout-prod-reg', b.id, c.id FROM b, c
             RETURNING id
           ),
           v AS (
             INSERT INTO public.product_variants(product_id, name, sku)
             SELECT id, 'Default', 'CHK-VAR-REG' FROM p
             RETURNING id
           ),
           off AS (
             INSERT INTO public.offers(variant_id, sku, list_price, sale_price, landed_cost, quantity, offer_type, status)
             SELECT id, 'CHK-OFF-REG', 1200, 950, 500, 3, 'standard', 'active' FROM v
             RETURNING id, sale_price
           ),
           ord AS (
             INSERT INTO public.orders(sid, status)
             VALUES ($1, 'bag')
             RETURNING id
           ),
           oi AS (
             INSERT INTO public.order_items(order_id, offer_id, quantity, unit_price)
             SELECT ord.id, off.id, 1, 100 FROM ord, off
             RETURNING order_id
           )
           SELECT ord.id AS order_id, off.sale_price::text AS expected_price
           FROM ord, off, oi`,
          [sid],
        )

        if (!fixture) throw new Error("Missing checkout_bag fixture")

        const [checkedOut] = await tx.unsafe<{ id: string }[]>(
          `SELECT public.checkout_bag($1::uuid, $2::text) AS id`,
          [fixture.order_id, sid],
        )
        expect(checkedOut?.id).toBe(fixture.order_id)

        const [after] = await tx.unsafe<
          { status: string; unit_price: string }[]
        >(
          `SELECT o.status::text AS status, oi.unit_price::text AS unit_price
           FROM public.orders o
           JOIN public.order_items oi ON oi.order_id = o.id
           WHERE o.id = $1::uuid`,
          [fixture.order_id],
        )
        expect(after?.status).toBe("payment_due")
        expect(Number(after?.unit_price)).toBe(Number(fixture.expected_price))

        await tx.unsafe("SAVEPOINT chk_err_not_bag")
        let notBagCode: string | undefined
        try {
          await tx.unsafe(`SELECT public.checkout_bag($1::uuid, $2::text)`, [
            fixture.order_id,
            sid,
          ])
        } catch (err) {
          // INTENTIONAL: expecting custom P0409 SQLSTATE when order is not a bag
          console.warn({
            error: String(err),
            context: {
              function: "checkoutBag.test",
              input_summary: { orderId: fixture.order_id },
              condition: "expected P0409 on non-bag order",
            },
          })
          notBagCode =
            typeof err === "object" && err !== null && "code" in err
              ? String((err as { code?: unknown }).code)
              : undefined
        } finally {
          await tx.unsafe("ROLLBACK TO SAVEPOINT chk_err_not_bag")
          await tx.unsafe("RELEASE SAVEPOINT chk_err_not_bag")
        }
        expect(notBagCode).toBe("P0409")

        throw new Error("ROLLBACK_CHECKOUT_REGRESSION")
      })
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "ROLLBACK_CHECKOUT_REGRESSION"
      )
        throw error
    } finally {
      await sql.end()
    }
  },
)
