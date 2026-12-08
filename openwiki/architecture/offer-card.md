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

**Status:** database work (#168) and storefront UI (#169) shipped on Stack #258
(applied to eph); remaining follow-ups (`promise-card.tsx` retirement,
`source`/`source_url` scoping, and shared PDP/card CTA handler) are tracked in
`.gossip/POST_STACK_HARDENING_BLUEPRINT.md`. This supersedes `ProductCard` +
`CardShell` + `catalog-grid` + `collection-section` + `promise-card`, all of
which are the PoC.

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
that is **11 cards from 5 products**; `iPhone 15 Pro` becomes four, and its
preorder is DEARER than the in-stock unit — something today's single "from
77,599" hides completely.

An earlier draft of this line said "13 cards from 7 products", counted before
the eligibility rule was settled. The two missing products are Galaxy A17 4G and
5G, whose eleven offers are all `standard` with `quantity = 0`: genuinely sold
out, so their absence is correct rather than a gap. Applying eligibility takes
the catalogue from 88 active offers to 69, and those 69 collapse to 11 cards.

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

### The closed-enum seam: what the database owns, what the client owns

The badge raises the same objection the CTA did — is this the database doing
presentation? — and it resolves the same way, but the reason is worth stating as
a rule, because it decides every future case.

> **The database owns facts and open-ended content. The client owns the mapping
> from CLOSED ENUMS to appearance. Neither crosses.**

A client may never branch on open-ended content, or adding a row becomes a
deploy. A database may never emit appearance, or the design system loses control
of its own palette. So anything that varies per collection and is unbounded is
**content**, and anything the client must style is a **small closed enum**.

The mock already has exactly this shape, and it is the right one:

```ts
type CollectionBadge = {
  kind: "hot" | "new" | "sale" // CLOSED. The client maps kind → glass tint.
  label: string //               OPEN.   The client prints it verbatim.
}
```

Add "Back to School" database-side: it picks an existing `kind` and sets its own
`label`. **Zero client code.** That is the whole requirement, met — and it is
why `kind` must stay a handful of visual roles rather than growing one value per
collection. The moment `kind` has as many values as there are collections, it
has become the slug and the seam is gone.

`-10% flash sale` is then simply a label the view composes — content, so the
database may build it:

```sql
case when kind = 'sale'
     then '-' || discount_pct || '% ' || c.badge_text  -- badge_text = 'flash sale'
     else c.badge_text
end
```

The same enum drives the rail's own header chip, so a collection and the cards
inside it cannot disagree about what colour it is.

### One shell, N collections

The two mocked variants are **not two components.** They are one
`CollectionRail` under two prop combinations — `withPromo` + counter for a
curated rail, `endsAt` + `tone="hot"` for a timed one. That is what makes a
collection a row rather than a release, so the shell's props ARE the database
contract:

| Rail prop   | Source                       | Note                                                  |
| ----------- | ---------------------------- | ----------------------------------------------------- |
| `id`        | `slug`                       |                                                       |
| `title`     | `title`                      |                                                       |
| `subtitle`  | `description`                | column already exists                                 |
| `offers`    | the joined offer cards       |                                                       |
| counter     | `shown_count`, `total_count` | **numbers, not a sentence** — grammar is the client's |
| `endsAt`    | `ends_at` (absolute)         | see the countdown note below                          |
| `withPromo` | `promo`, `promo_kind`        | derived from paired promo payload & kind              |
| `tone`      | `badge_kind`                 | shared with the card badge                            |

### Schema changes this implies

**Drop `auto_rules`.** A jsonb rules column is what produced the short-circuit
bug, and it cannot express either rule actually wanted. Replace it with the
`type` enum carrying one view branch each:
`manual | newest | most_wishlisted | market_savings`. A new **collection** is
then a row; a new **rule** is a migration — which is correct, because a new rule
is new logic, and pretending otherwise is exactly the mistake `auto_rules` made.

**Drop `show_timer`.** A stored boolean that can disagree with `ends_at` is the
same defect as `in_stock` being unconditionally true. The timer shows iff
`ends_at is not null and ends_at > now()`. Derive it.

**Add `collection_offers (collection_id, offer_id, position)` — OFFER-level and
literal.** This is the join table the views should be built on, and it replaces
product-level `collection_items`.

There is no product/offer duality to model. The "clear all iPhone 15 Pros" case
looks like product-level membership but isn't: **it is a pricing action on
offers**, and membership follows from the discount rather than causing it. Bulk
authoring stays an admin gesture that expands product → offers at WRITE time, so
stored membership is always literal and the view stays a plain join. The one
honest cost: a new offer added to an already-collected product does not join
itself. That is arguably correct — inclusion should be deliberate — but it is a
real behaviour to accept, not an oversight.

### The three collections, honestly

- **Hot Deals** — `manual`, seeded with `ends_at = null` by default so the
  collection does not expire silently after migration; merchandisers set an
  explicit `ends_at` when running a timed countdown flash sale. Curated beats
  generated here: a flash sale is a decision, and `has_discount: true` was a
  rule standing in for one.
- **New Arrivals** — `newest`, ordered by **offer** `created_at desc` with one
  representative offer per product in `vw_collection_members` (so a product with
  multiple new variants does not crowd the rail).
- **Customer Favorites** — `most_wishlisted`, and therefore **not shipped until
  wishlists are.** It has no data source today. A rail that silently means "the
  cheapest five" is worse than an absent rail, so it stays `is_active = false`
  rather than being kept alive by a rule that lies.

### The promo card is a shell too, and its content is a jsonb payload

`PromoCard` takes no props and hardcodes an eyebrow, a title, a CTA label and an
image. So by the rule above it is the same finding as the rails: **one shell, N
promos, driven by data** — it just has not been given its data yet. Its purpose
is broader than merchandising a collection: breaking grid monotony, trust and
promise copy, and possibly ad slots. It replaces the `promise-card` PoC.

The payload lives in an **optional jsonb column on `collections`**, not a
separate table. It is 0:1 with a collection and has no independent lifecycle, so
a table would buy a join and nothing else.

**This is not the `auto_rules` mistake, and the difference is the whole point:**

> jsonb is fine for a payload **nothing branches on**. It is poison for a
> **predicate**.

`auto_rules` failed because SQL had to interpret it —
`auto_rules ->> 'has_discount'` inside a `WHERE`, which is exactly where the
null short-circuit came from. A promo payload is passed through to the client
verbatim; no query reads inside it, so no query can misread it.

Two constraints keep it honest:

- **`promo_kind` is a real enum column, not a jsonb key.** Which promo shell to
  render is closed and the client styles it, so it obeys the same closed-enum
  seam as `badge_kind`. Only the words and the image go in the payload.
- **The payload needs an explicit Zod schema at the boundary.** `supazod` types
  jsonb as `Json`, i.e. unvalidated, so a mistyped key would render a blank card
  with no error. This is the one cost of jsonb over columns and it is paid in a
  schema, not in hope.

Two smaller notes: the mock's promo image is `alt=""`, which is right only while
the image is decorative — an ad or a product shot needs authorable alt text. And
its CTA is a `<button>` with no handler, the same dead end as `See all`.

**Ad slots do not share this shell.** A third-party ad is script injection with
its own consent and CSP story; letting one component render both would give the
trust card an ad's attack surface. And promo content is rendered as TEXT — never
as HTML from the database.

### Defects in the mock itself

- **`Countdown` takes a `seconds` snapshot at mount.** On a server-rendered,
  cached page that restarts from a stale number on every hit. It must take the
  absolute `endsAt` and compute against `Date.now()`, which also survives tab
  sleep, where a `setInterval` decrement silently drifts.
- **The countdown rewrites its `aria-label` every second**, so a screen reader
  announces it continuously. The accessible name should be coarse (minutes) with
  the per-second digits hidden.
- **`See all` points at `#${id}}`** — a placeholder anchor standing in for a
  real collection route.
- **`scrollBy(452)`** is a magic number tied to a card width it does not read.
  Scroll-snap, or measure the item.
- **`tabIndex={0}` on a `role="group"` scroller** adds a tab stop that announces
  nothing actionable.

## Deferred: the `shop/*` shell — but one piece of it is not

The `shop/*` pages are a functional mess awaiting redesign, and redesigning them
here would be scope creep. Deferred deliberately. What is worth writing down now
is the observation, because it is the same one that produced this whole slice:

**`shop/collections/hot-deals` and `shop/search?q=` are one page under different
data**, exactly as the two rails turned out to be one component and the four
cards one primitive. The shell takes a dataset descriptor — a title, a
breadcrumb trail, a facet list and a row source — rather than existing once per
entry point.

That also dissolves the filter question rather than answering it. "Popout for
deals, sidebar for shopping" would re-introduce two pages through the back door.
Instead: **the available facets are data** (a deals collection simply offers
fewer), and **the presentation is viewport** (sidebar at `lg`, sheet below). Not
a per-page-type decision at all.

**The one non-deferrable piece:** the rail's `See all` needs a real destination.
Shipping it against `#slug` would be a knowingly dead link, which is the same
class of defect as the mock's promo button. So the collection route must exist
before the rails ship, even if the page behind it is still the current PoC.

## What shipped in the database

Applied to eph across the #168 migration chain (`20260805124452` through
`20260806034044`, plus hardening fixes; intermediate PLP rebuilds are scheduled
for a pre-release squash in `.gossip/POST_STACK_HARDENING_BLUEPRINT.md`).
`vw_storefront_plp` could back none of the above, and fixing it needed a layer
that did not exist.

### Four views, because two surfaces need different rows

```
vw_plp_base           one row per eligible OFFER. Facts only.
vw_collection_members (collection_id, offer_id, position). Membership only.
vw_offer_cards        vw_plp_base + badge. Everything a card renders, per offer.
vw_storefront_plp     vw_offer_cards where is_representative. The grid.
```

The base layer exists to break a cycle: a card needs its collection badge, so it
needs membership, and the `newest` rule needs the eligible-offer set. It also
gives membership **one** definition — it previously had two,
`vw_homepage_collections` and `collection_product_ids()`, carrying the same
broken `OR` chain in both.

`vw_offer_cards` is separate from the grid because **the grid and a rail need
different rows.** The grid shows one card per `(product, offer_type)` — the
cheapest, so a product does not appear four times. A rail shows the offers its
collection actually holds. Collapsing these was a real bug, caught in
verification: New Arrivals came back **empty** and Save with Pedie showed 2 of
49, because every collected offer that was not its group's cheapest was silently
dropped. It matters editorially too — hand-picking the 256GB excellent unit for
a flash sale should put _that_ offer in the rail.

### Pricing semantics, established by measurement not assumption

| Column       | Meaning                | Evidence                                           |
| ------------ | ---------------------- | -------------------------------------------------- |
| `sale_price` | what the shopper pays  | `SET unit_price = off.sale_price` on order build   |
| `list_price` | the former Pedie price | `sale_price > list_price` on **zero** of 88 offers |
| `msrp`       | market price           | `get_pdp_data` already saves against `sale_price`  |

So **discount = `list_price - sale_price`** and **market saving =
`msrp - sale_price`**, each shown only when the reference exceeds what is
charged. Getting the operands the other way round would render an inverted
strike-through, which is a pricing misstatement rather than a cosmetic bug —
hence the evidence column.

`msrp` is deliberately **never** the struck compare-at: it exceeds price on 49
of 88 offers, so striking it would invent a discount on more than half the
catalogue. It earns its keep as the `market_savings` collection rule instead,
where the rail's own title supplies the framing the number needs.

### What the old view got wrong, beyond the grouping

- **`discount_badge` was inverted from the prices beside it.** It read the
  `discounts` campaign table, whose single active row sits on a preorder whose
  `list_price` equals its `price` — a "10% OFF" badge on an undiscounted card —
  while the three offers with a real markdown had no row and so showed nothing.
  The new view derives the pill and the strike from **one** pair, so they cannot
  disagree.
- **`discounts` is not used by the browse path at all any more.** It conflated
  coupons with promotions, and promotions turned out to be collections wearing a
  different coat. Coupons remain a real concept; they are just not this one. The
  table still backs `apply_bag_coupon`, `checkout_bag`, `vw_bag_totals`,
  `get_facet_counts` and `get_filtered_products`, so retiring it is a checkout
  slice and awaits the admin area.
- **The stock filter, stated correctly.** `quantity > 0` applied to every type,
  which wrongly hid **three zero-quantity preorder offers** — stock is
  meaningless for a preorder. It is now
  `quantity > 0 OR offer_type <> 'standard'`. **Correction to an earlier draft
  of this file:** the Galaxy A17 4G/5G exclusion was described as part of the
  same defect. It is not. All 11 of their offers are `standard` with
  `quantity = 0`, so they are genuinely sold out and staying hidden is right.
  The eligible set went from 88 active offers to 69.

### Columns deleted, each a small untruth

- `representative_price` duplicated `price_min` exactly, zero rows differing
- `in_stock` was unconditionally true; the `WHERE` already guaranteed it
- `product_images` was an `ARRAY[]` that always held exactly one URL
- `conditions[]` sorted alphabetically rather than by the quality ladder, and is
  meaningless now that a card is one offer with one grade
- `discount_badge`, above

### No rating columns

The card spec gives the card a rating slot, and the DB deliberately does not
fill it. `reviews` holds zero rows, is keyed per product rather than per offer,
and has no link to an order item — so "verified purchase" could not be
structural. It is scheduled for removal (YAGNI, and it awaits the admin area),
and wiring the card to a table already being torn out would be building on sand.
The slot stays empty until reviews are respecified in `account-area.md`.

### Consequences to accept

- Pagination counts become cards, not products — 11 rows where the shopper sees
  5 products.
- `getRelatedStorefrontProducts` does `.neq(product_slug).limit(4)`, which with
  per-type rows can return four cards of two products. Needs
  `DISTINCT ON (product_id)`.
- Both rule-driven collections cap at **one offer per product**. Ranking raw
  offer recency was tried first and produced a rail of eight cards for the same
  iPhone 15 Pro, because a reseller intakes stock in batches and a batch shares
  a timestamp. This reverses the "no dedup" position taken earlier in this file:
  it was right that offer recency is truthful and wrong that a rail could use it
  raw.

## Deferred, specced separately

Both are account-shaped and both would scope-creep this slice. See
`openwiki/architecture/account-area.md`.

- **Wishlist.** The heart renders but is hidden until specced.
- **Reviews.** The card has the slot. **An offer with no reviews is NOT rated
  zero — it is unrated**, and the zero state must say so without shifting the
  layout. What fills that space instead is undecided.
