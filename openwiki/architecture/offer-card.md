---
type: Reference
title: The offer card, the PLP grid and collection rails
description:
  One card per offer, not per product — what the card shows, where each badge
  comes from, who resolves the CTA, and the database work the current
  vw_storefront_plp needs before any of it can be built.
tags: [ui, plp, offer-card, collections, badges, cta, database, coss]
---

# The offer card, the PLP grid and collection rails

**Status:** designed (Magic Patterns concept settled 2026-08-05), database work
not started. This supersedes `ProductCard` + `CardShell` + `catalog-grid` +
`collection-section` + `promise-card`, all of which are the PoC.

## One card per OFFER, never per product

The current PLP renders one card per product, folding every offer type into one
row: `iPhone 15 Pro` shows one price drawn from `min(price)` across standard,
preorder, affiliate and offsite together. Thirty-one offers behind one number.

That card cannot answer the only question it is asked — **what happens if I
press the button** — because the answer differs per offer type: a bag, a
deposit, a trip to Jumia, a WhatsApp thread. It also cannot carry the condition
grade, because a product-level card spans several grades at once, and stacking
every grade badge on one card was the confusion the concept set out to kill.

So the grid is keyed **`(product_id, offer_type)`**. For the current catalogue
that is 13 cards from 7 products; `iPhone 15 Pro` becomes four, priced 77,599 /
79,099 / 78,199 / 78,999 — and note the preorder is DEARER than the in-stock
unit, which today's single "from 77,599" hides completely.

**Nothing else disambiguates them.** No "type" badge: the CTA already says it,
in colour, icon and words. A badge repeating the button is chrome.

## What the card shows

Top to bottom, and every line is a fact the database holds:

| Slot         | Content                                        | Source                              |
| ------------ | ---------------------------------------------- | ----------------------------------- |
| Image        | 1:1, no hover-scale                            | offer → variant → product waterfall |
| Badge        | ONE, top-left, over the image                  | see below                           |
| Meta         | `brand · storage · colour`                     | offer + variant                     |
| Name         | product name                                   | product                             |
| Rating       | stars + count, or the unrated state            | reviews (see §Reviews)              |
| Price        | price, struck compare-at, discount pill        | offer + discount                    |
| Availability | one line, e.g. "in stock", "ships from abroad" | offer type + stock                  |
| Action row   | the CTA, and the wishlist heart                | see §CTA                            |

## The badge slot: merchandising first, grade as fallback

**Exactly one badge**, and the precedence is a rule, not a preference:

1. **A collection badge, if the offer is in a collection** — `Hot`, `New`,
   `-10% flash sale`. It is inherited from the collection and it is **the
   offer's property to show off, everywhere it appears, including the PDP.** It
   earned it.
2. **Otherwise the condition grade FOR THAT OFFER** — `excellent`, `good`. Never
   a list, because the card is one offer and one offer has one grade.

Two collisions to resolve, both real:

- **`-10% flash sale` vs a bare `-10%`.** The collection-inherited badge always
  carries the words "flash sale" and pairs with the struck compare-at price. A
  plain `-10%` is the inline pill for an ordinary per-offer discount — rarer,
  and it would read as the same thing if both were bare numbers.
- **`New` the merchandising badge vs `new` the condition grade.** These are
  different concepts wearing one word. **The condition grade is renamed at the
  database level: `new` → `brand new`.** An enum rename, not an alias and not a
  display-time mapping — a client that translates a value is a client that can
  disagree with another client.

Merchandising badges are **glassmorphic**: coss/shadcn backdrop blur plus a
colour tint, because they sit over photography and a solid pill there is a
sticker. The grade badge is not — it is a plain, quiet chip.

## The CTA: the database supplies the FACT, the client picks the button

A reversal of the sibling-stack decision, and deliberate. There, the DB emitted
a whole `cta` object — kind, label, url — and the client printed it. For the
card the useful split is different:

- **The database supplies `offer_type`** (and `source_url` / the WhatsApp deep
  link, which are data the client cannot know).
- **The client maps type → button variant, icon and label.**

The reason is that there is then **one add-to-bag handler in the client**,
serving the PDP buy box and every PLP card, rather than each surface re-deriving
intent from a label string. The missing piece was never the label — it was the
type, and the type is the thing the DB should say.

| Offer type  | Button                     | Icon     | Label              |
| ----------- | -------------------------- | -------- | ------------------ |
| `standard`  | `primary`, full brand fill | bag      | Add to Bag         |
| `preorder`  | `accent`, tinted           | clock    | Preorder           |
| `affiliate` | `secondary`, neutral       | external | Get it on {source} |
| `offsite`   | `secondary`, neutral       | WhatsApp | Order on WhatsApp  |

Only the in-stock action wears the full brand fill, because it is the only one
that transacts on Pedie now. Preorder is the same hue, tinted: same family,
lower commitment. The two off-platform actions are deliberately neutral — they
leave Pedie, so they should not wear its strongest signal. **Not** WhatsApp
brand green: it collides with our primary.

`add-to-bag.tsx` currently renders everything in primary, so a shopper cannot
tell a preorder from an in-stock purchase before pressing. Same handler, same
mapping, both surfaces.

## Two targets, one card

- **The button adds that offer to the bag** (or leaves, for the off-platform
  types).
- **The card opens the PDP.**

The card therefore CANNOT be a link wrapper — a button inside an anchor is
invalid HTML and breaks both, which is what `CardShell`'s `<Link>` would force.
The title carries the link and a stretched pseudo-element covers the card, with
the action row above it in z-order: one big target, valid markup, real buttons.

## Collections and the promo card

The collection rails replace the current `collection-section` PoC, and the
**`PromoCard` replaces `PromiseCard`** — it sits inside the grid as a cell
rather than as a separate band, so a merchandising slot costs no extra vertical
space. Two rail variants were mocked: one seeding a `PromoCard` into the rail,
one carrying a countdown.

### The collections machinery is broken, and it is not subtle

Measured on eph 2026-08-05. Three collections exist; **two of them are the same
list under different names.**

| Collection         | type         | `auto_rules`             | Members returned              |
| ------------------ | ------------ | ------------------------ | ----------------------------- |
| Hot Deals          | `flash_sale` | `{"has_discount": true}` | 1 — iPhone 15 Pro Max         |
| Customer Favorites | `automatic`  | **null**                 | 5 — every product             |
| New Arrivals       | `automatic`  | **null**                 | 5 — every product, same order |

The cause is an `OR` chain in `vw_homepage_collections`:

```sql
col.auto_rules IS NULL
  OR ((col.auto_rules ->> 'has_discount')::boolean) IS DISTINCT FROM true
  OR plp.discount_badge IS NOT NULL
```

A null `auto_rules` short-circuits the whole predicate to true, so the
collection matches **every row in the PLP**, ordered by price and capped at
`max_items`. "New Arrivals" is not new arrivals — it is the cheapest N products.
"Customer Favorites" has never seen a favourite. The homepage renders the same
five products twice.

Neither rule exists to be written, either: there is no "arrived recently" or
"most ordered" predicate anywhere. `auto_rules` supports exactly one key,
`has_discount`.

**Other findings in the same pass:**

- **`Hot Deals` sets `show_timer = true` with `starts_at` and `ends_at` both
  null.** The countdown variant has nothing to count down to. Either the timer
  is driven by a window the collection must carry, or `show_timer` is a lie.
- **The membership join is `ci.product_id = plp.product_id`.** Once the PLP is
  keyed `(product_id, offer_type)`, `product_id` stops being unique and this
  join fans out — one collection entry yielding a row per offer type. It must
  become an offer-level join or explicitly collapse.
- **`collection_items` is product-level**, so a manual collection cannot pick a
  particular offer. Badge inheritance is therefore per-product for manual
  collections and per-offer for rule-based ones — the same product/offer
  mismatch the card exists to fix, one layer down.
- **`vw_homepage_collections` re-embeds the PLP card** as a hand-built
  `jsonb_build_object` listing every PLP column twice over. Change the PLP's
  shape and this view keeps silently emitting the old one. Two definitions of "a
  card" is one too many.
- **`badge_text` alone cannot render the badge the concept asks for.**
  `-10% flash sale` composes the collection's identity with a PER-OFFER discount
  percentage; the collection only holds `"SALE"`. So the badge is a composition
  of collection + offer, not a stored string.

## The database work this needs

`vw_storefront_plp` cannot back any of the above. Measured 2026-08-05.

**Blocking:**

1. **Regroup to `(product_id, offer_type)`.** Today it is `GROUP BY product`.
2. **Emit `offer_id`** — the express Add has nothing to add without it.
3. **Emit `offer_type`** — the client cannot pick a button without it.
4. **Emit the off-platform destination** (`source_url`, WhatsApp deep link) for
   the two types that leave.
5. **Emit the collection badge**, inherited, so the card and the PDP agree.
6. **Emit the condition grade** for the card's own offer.
7. **Fix the stock filter.** `WHERE o.quantity > 0` currently hides two whole
   products (Galaxy A17 4G and 5G, 11 offers between them) and makes a
   preorder-only product visible only by luck. The rule the sibling functions
   already use is right: `quantity > 0 OR offer_type <> 'standard'`. A sold-out
   standard offer drops its card entirely — that unit belongs to someone else.

**Boy-scout, same pass:**

8. `representative_price` duplicates `price_min` exactly — zero rows differ.
9. `in_stock` is unconditionally true; the `WHERE` already guarantees it.
10. `product_images` is `ARRAY[…]` of always exactly one URL.
11. `conditions[]` sorts alphabetically (`ORDER BY o2.condition::text`), not by
    the quality ladder the PDP uses.
12. **Rename the `new` condition grade to `brand new`** (see §Badges).

**Consequences to accept:**

- Pagination counts become cards, not products — `count: "exact"` over 13 rows
  where the shopper sees 7 things.
- `getRelatedStorefrontProducts` does `.neq(product_slug).limit(4)`, which with
  per-type rows can return four cards of two products. Needs
  `DISTINCT ON (product_id)`.

## Deferred, specced separately

Both are account-shaped and both would scope-creep this slice. See
`openwiki/architecture/account-area.md`.

- **Wishlist.** The heart renders but is hidden until specced.
- **Reviews.** The card has the slot. **An offer with no reviews is NOT rated
  zero — it is unrated**, and the zero state must say so without shifting the
  layout. What fills that space instead is undecided.
