/**
 * WHICH OFFER A CHIP LANDS ON.
 *
 * The configurator has three axes and a product rarely fills the whole grid, so
 * some combinations do not exist. Treating every axis as a hard constraint left
 * chips that looked live and did nothing: on the 512GB iPhone 15 Pro, which has
 * exactly one offer, ALL FIVE condition chips were inert while showing prices.
 *
 * THE TAPPED AXIS ALWAYS WINS. Whatever the shopper just touched is honoured
 * absolutely, and the others yield until something matches. The last rung — the
 * tapped axis alone — always finds an offer, so a dead end is impossible.
 *
 * THAT GUARANTEE HAS A PRECONDITION: every chip must be derived from the same
 * `offers` list this searches. Deriving one from the VARIANTS instead breaks
 * it, because `get_pdp_data` returns active variants that carry no active
 * offer, and a chip for one of those resolves to nothing — the inert chip this
 * exists to prevent, reintroduced by the caller. All three axes are derived
 * from `offers` for exactly this reason.
 *
 * THE OTHERS YIELD CHEAPEST-INTENT-FIRST: colour, then storage, then condition.
 * That is the order a shopper asks in — what condition is it in, what storage,
 * and only then is there another colour — so the thing they care least about is
 * the first to give way. A shopper will take the colour that is available if
 * the grade is what they wanted.
 *
 * The consequence worth knowing: tapping a storage that this grade does not
 * come in WILL move the grade, because the alternative is the dead chip this
 * replaces. The chips visibly move, so the trade is legible rather than silent.
 *
 * THE OTHER CLIENTS MUST MATCH. The Flutter app and the WhatsApp flow read the
 * same catalogue, so this rule is a shared contract, not a web detail. It lives
 * in the client rather than in Postgres only because it needs to know which
 * control was tapped, which is a fact about a gesture, not about the goods.
 */

export type Axis = "condition" | "storage" | "color"

/** Lowest intent first: the first to give way when nothing matches. */
const YIELD_ORDER: readonly Axis[] = ["color", "storage", "condition"]

/**
 * Storage and colour are nullable on the offer: not every product has them, and
 * an accessory may carry neither. A required value never matches an offer that
 * lacks the axis, which is correct — you cannot land on a colour that is not
 * there.
 */
type Configurable = {
  condition: string
  // `undefined` spelled out because `exactOptionalPropertyTypes` is on: an
  // optional marker alone would reject an offer whose storage is present-but-
  // undefined, which is exactly what the schema produces.
  storage?: string | null | undefined
  color?: string | null | undefined
  sale_price: number
}

type Wanted = Partial<Record<Axis, string | null | undefined>>

function matches(offer: Configurable, wanted: Wanted): boolean {
  return YIELD_ORDER.every(axis => {
    const want = wanted[axis]
    return want == null || offer[axis] === want
  })
}

/**
 * The cheapest offer honouring `pin`, relaxing the other axes in yield order
 * until one matches. Returns undefined only when no offer carries the pinned
 * value at all, which the callers prevent by deriving the chips from the
 * offers.
 */
export function resolveOffer<T extends Configurable>(
  offers: readonly T[],
  wanted: Wanted,
  pin: Axis,
): T | undefined {
  const droppable = YIELD_ORDER.filter(axis => axis !== pin)
  let required: Wanted = { ...wanted }

  for (const axis of [...droppable, null]) {
    const found = offers
      .filter(offer => matches(offer, required))
      .reduce<T | undefined>(
        (best, offer) =>
          best === undefined || offer.sale_price < best.sale_price
            ? offer
            : best,
        undefined,
      )
    if (found !== undefined) return found
    if (axis === null) break
    required = { ...required, [axis]: undefined }
  }

  return undefined
}
