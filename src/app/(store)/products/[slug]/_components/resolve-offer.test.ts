import { describe, expect, test } from "bun:test"
import { resolveOffer } from "./resolve-offer"

function offer(
  sku: string,
  condition: string,
  storage: string,
  color: string,
  sale_price: number,
) {
  return { sku, condition, storage, color, sale_price }
}

/**
 * Modelled on the real iPhone 15 Pro: a full 256GB line, a single 512GB unit,
 * and one 128GB grade. That shape is what produced five dead chips.
 */
const CATALOGUE = [
  offer("a", "brand new", "256GB", "Blue", 89999),
  offer("b", "brand new", "256GB", "Black", 91000),
  offer("c", "excellent", "256GB", "Blue", 84599),
  offer("d", "good", "256GB", "Black", 78999),
  offer("e", "acceptable", "512GB", "Blue", 77599),
  offer("f", "premium", "128GB", "Black", 99499),
  // Exists so the two yield orders DIVERGE. Without it, "good" is reachable
  // only at 256GB/Black, and dropping colour first or storage first both land
  // on `d` — every test passed with the order reversed, which made the order
  // itself untested. With `g`, keeping the storage lands on `d` and keeping the
  // colour lands on `g`.
  offer("g", "good", "128GB", "Blue", 70000),
]

describe("resolveOffer", () => {
  test("takes the exact combination when it exists", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "brand new", storage: "256GB", color: "Blue" },
      "condition",
    )
    expect(found?.sku).toBe("a")
  })

  test("takes the cheapest when several match", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "brand new", storage: "256GB" },
      "condition",
    )
    expect(found?.sku).toBe("a")
  })

  /**
   * THE BUG THIS EXISTS FOR. Standing on the lone 512GB unit, every other grade
   * had no 512GB counterpart, so every condition chip did nothing while showing
   * a price. Storage yields and the tap lands.
   */
  test("a grade this storage does not carry still lands", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "brand new", storage: "512GB", color: "Blue" },
      "condition",
    )
    expect(found?.condition).toBe("brand new")
    expect(found?.sku).toBe("a")
  })

  /**
   * Colour gives way before storage, because it is the last thing asked.
   *
   * THIS IS THE ONE ASSERTION THAT PINS THE ORDER. "Good" is reachable at the
   * standing storage (`d`, 256GB Black) and at the standing colour (`g`, 128GB
   * Blue) but not at the pair, so the two orders land on different units.
   * Reverse `YIELD_ORDER` and this fails; every other test still passes.
   */
  test("colour yields before storage", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "good", storage: "256GB", color: "Blue" },
      "condition",
    )
    expect(found?.sku).toBe("d")
    expect(found?.storage).toBe("256GB")
    expect(found?.color).toBe("Black")
    // Not the cheaper Blue one: keeping the size beats keeping the colour.
    expect(found?.sku).not.toBe("g")
  })

  test("both yield when only the grade can be honoured", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "premium", storage: "256GB", color: "Blue" },
      "condition",
    )
    expect(found?.sku).toBe("f")
  })

  /**
   * The pin is the gesture, so it wins over the ranking. Tapping a storage this
   * grade does not come in moves the grade — the alternative is the dead chip
   * this replaces, and the grade chip visibly moves with it.
   */
  test("tapping storage honours the storage, moving the grade if it must", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "acceptable", storage: "128GB", color: "Blue" },
      "storage",
    )
    // Nothing acceptable comes in 128GB, so the grade gives way — and among
    // what is left at that size, the cheapest wins.
    expect(found?.storage).toBe("128GB")
    expect(found?.sku).toBe("g")
  })

  test("tapping a colour honours the colour", () => {
    const found = resolveOffer(
      CATALOGUE,
      { condition: "acceptable", storage: "512GB", color: "Black" },
      "color",
    )
    expect(found?.color).toBe("Black")
  })

  /**
   * The guarantee the callers depend on: derive the chips from the offers and
   * no chip can ever be inert.
   */
  test("every value present on an offer resolves from every configuration", () => {
    const axes = ["condition", "storage", "color"] as const
    for (const pin of axes) {
      const values = [...new Set(CATALOGUE.map(o => o[pin]))]
      for (const value of values) {
        for (const standing of CATALOGUE) {
          const found = resolveOffer(
            CATALOGUE,
            {
              condition: standing.condition,
              storage: standing.storage,
              color: standing.color,
              [pin]: value,
            },
            pin,
          )
          expect(found).toBeDefined()
          expect(found?.[pin]).toBe(value)
        }
      }
    }
  })

  test("a value no offer carries resolves to nothing", () => {
    expect(
      resolveOffer(CATALOGUE, { condition: "for_parts" }, "condition"),
    ).toBeUndefined()
  })

  test("an empty catalogue resolves to nothing", () => {
    // Typed, because an untyped `[]` infers the element as `never` and the
    // return collapses to something the linter reads as a void expression.
    const empty: typeof CATALOGUE = []
    const found = resolveOffer(empty, { condition: "brand new" }, "condition")
    expect(found).toBeUndefined()
  })
})
