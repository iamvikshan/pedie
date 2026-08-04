/**
 * BALANCED PAGES for small, already-loaded sets.
 *
 * Distinct from the catalogue's pagination, which is DB-driven `limit`/`offset`
 * because the set is large and lives in Postgres. This is for sets that arrive
 * whole — a product's siblings come inside `get_pdp_data` — where a round trip
 * per page would be a query for rows already in memory.
 *
 * The split decides nothing about WHICH offers exist or in what order; the DB
 * owns both. It only decides how many are painted at once.
 */

/** Past this a page is a wall of cards rather than a choice. */
export const MAX_PER_PAGE = 5

/**
 * The size of each page, evened out so no page is left with a stub.
 *
 * A plain `slice(0, 5)` walk turns 7 into `5 + 2`, and that second page reads
 * as an afterthought — the shopper has already decided the good ones were on
 * page one. Spreading the same 7 as `4 + 3` gives both pages equal weight, so
 * turning the page feels like the other half rather than the leftovers.
 *
 * The page count is fixed first from `MAX_PER_PAGE`, so evening out can only
 * ever make pages smaller, never push one past the cap.
 *
 * ```
 *  n=5  → [5]         n=10 → [5, 5]
 *  n=6  → [3, 3]      n=11 → [4, 4, 3]
 *  n=7  → [4, 3]      n=13 → [5, 4, 4]
 *  n=9  → [5, 4]      n=16 → [4, 4, 4, 4]
 * ```
 *
 * There is deliberately no page-size control. Every shopper sees the same
 * shape, and one fewer thing can be set to something that looks broken.
 */
export function balancedPageSizes(total: number): number[] {
  if (total <= 0) return []
  if (total <= MAX_PER_PAGE) return [total]

  const pages = Math.ceil(total / MAX_PER_PAGE)
  const base = Math.floor(total / pages)
  const extra = total % pages

  return Array.from({ length: pages }, (_, i) => (i < extra ? base + 1 : base))
}

/** Where each page starts and ends, ready for `slice`. */
export function pageBounds(
  total: number,
  page: number,
): { start: number; end: number } {
  const sizes = balancedPageSizes(total)
  const index = Math.min(Math.max(page, 0), Math.max(sizes.length - 1, 0))

  let start = 0
  for (let i = 0; i < index; i++) start += sizes[i] ?? 0

  return { start, end: start + (sizes[index] ?? 0) }
}

/**
 * Which page a given position lands on — so a surface can open on the page
 * holding the item the shopper is already looking at, rather than page one.
 */
export function pageOfIndex(total: number, itemIndex: number): number {
  const sizes = balancedPageSizes(total)
  let seen = 0
  for (const [page, size] of sizes.entries()) {
    seen += size
    if (itemIndex < seen) return page
  }
  return Math.max(sizes.length - 1, 0)
}
