---
type: Reference
title: shadcn Base UI Migration Plan
description: >
  Corrected plan for moving Pedie's UI onto coss ui (Base UI) after the first
  attempt was reverted. Records why it was reverted, the locked token decisions,
  the particle-to-surface map, the gaps coss does not cover (deferred, to be
  built as first-party particles), the group scoping, and the guards that now
  make the failure mode impossible to repeat.
tags: [ui, shadcn, base-ui, primitives, migration, elpida, design-system]
---

# shadcn Base UI Migration Plan

**Locked:** Base UI (`@base-ui/react`) is the **single** headless primitive
system. shadcn made it the default for new projects in 2026; it is v1-stable and
ships as one package. We never run two headless libraries in parallel — the lone
`@radix-ui/react-separator` dep is retired as part of this migration.

**Boy-scout rule:** we do not big-bang this. Each time `/elpida` needs a
primitive, that primitive gets built properly and its legacy counterpart gets
banned in the same pass.

---

## Amendments

- [2026-07-27] Mass migration of `inputs/` primitive set to `shadcn/base-ui`
  counterparts. Legacy files `checkbox.tsx`, `field.tsx`, `form-field.tsx`,
  `radio.tsx`, `search-field.tsx`, `textarea.tsx` have been removed and replaced
  by new canonical components in `src/components/ui/`.
- [2026-07-29] **Full storefront migration plan locked** (this doc's §Full
  migration plan below). Supersedes the boy-scout-only mode: the migration is
  now executed as a phased, component-by-component sweep with the
  ban-first-lint-hunt tactic, per-phase commits, and Playwright visual review.
- [2026-07-29] **coss pivot.** The component source of truth is now **coss ui**
  (the official Cal.com design system, built on `@base-ui/react`), not raw
  shadcn templates. Resolution ladder: coss particle → coss primitive → Base UI
  styled-to-match → custom (last resort). coss CSS goes to the sinkhole;
  structure/radii adopted, tokens remain ours. Primitives are final and may not
  be modified inline by callers. See §coss migration plan (supersedes §Full
  migration plan).

- [2026-07-31] **First coss attempt REVERTED (`f4aa202`).** The adoption landed
  the primitives but not the compositions. `src/components/**` and `src/app/**`
  are back at `a5273a4`; the 31 files the attempt added were deleted. Kept,
  because none of it is UI: the `get_or_create_bag` ambiguity migration,
  `bun.lock`, `components.json` (the `@coss` registry wiring), and this page's
  particle research. Superseded by §Corrected plan below, which is now the
  single source of truth for this branch.

- [2026-08-02] **Groups A-D merged to `main` (`c3aadaa`).** Tokens, icons,
  primitives and the first particles are shipped. Remaining work is scoped in
  §Carousel architecture and §Squatters below, which supersede the carousel and
  first-party-particle entries in §Deferments.

- [2026-08-02] **`PillDock` is cancelled; `ControlIsland` replaces it.** The
  name and the scope were both wrong. It is not a dock, and it never had the
  consumers the deferment claimed — see §Carousel architecture and §Squatters.

## Carousel architecture (locked 2026-08-02)

### Three parts, and nothing else

Every carousel in the app needs exactly two controls, and there are two
arrangements of the first:

| Part                  | What it is                                    |
| --------------------- | --------------------------------------------- |
| **Buttons A**         | prev/next at the island's two ends            |
| **Buttons B**         | prev/next flanking the card, one at each edge |
| **CarouselIndicator** | dot-to-dash on the active slide               |

Buttons A sit at the **capsule's edges** with the indicator and play/pause
between them, not bunched on one side. The thing that moves you belongs at the
end you reach toward; grouping both arrows together made the pill read as a
toolbar rather than a transport.

`CarouselPrev` and `CarouselNext` are separate exports precisely so that A and B
are an _arrangement_ rather than two components. **A and B are alternatives, not
combinable** — no surface needs both.

### Confirmation versus comparison decides the expansion

This is the rule; everything below follows from it.

- A **bag stack** is N _identical_ units: same offer, same condition, same
  price. The only per-unit difference is IMEI, grade, battery. The shopper is
  **confirming**, not comparing, so stepping through them sequentially is fine.
- **PDP siblings** are _differing_ offers: other conditions, other prices. The
  shopper is **comparing**, and sequential is the weakest way to compare — it
  forces them to remember the previous item.

So: carousel everywhere, and the desktop PDP earns a **popover** because that is
where comparison happens and where there is room for it. Mobile PDP gets a
**drawer**, not a popover: on a small screen a popover is just a worse dialog,
and a shopper who has to remember the last card to compare is being asked to
think, which is the thing we refuse to make them do. The breakpoint is the
existing `max-md` (768), already used by `bag-drawer.tsx`.

### The bag picker is one segmented track (locked 2026-08-03)

Owned units and available units share a single scroll-snap track. They are not
two carousels, not two modes, and not one carousel with a toggle: the shopper
swipes from what they have into what they could have without crossing an
interaction boundary. A separate "add a similar unit" control is the seam made
of chrome, and chrome is the wrong material for a seam.

**The segments look different, and that is the whole safety argument.** Owned
units render as filled bag rows carrying a line total. Available units render as
outlined cards whose price reads as `add for KES X`. The boundary between the
two is visible in the track, so passing it is something the shopper SEES rather
than something they infer from an icon changing under their thumb.

**Both cards keep the same rhythm** — image, details, price-and-action — so the
track has ONE height and nothing below it moves when the shopper crosses the
seam. Measured at drawer width: track 110px, subtotal fixed at the same offset
on either side of the seam.

Within that rhythm the action control still differs in shape, label and colour,
never only in icon: the bag row keeps a bare ghost trash, the available card
carries an outlined, tinted, labelled `Add` beside a tinted asking price. Remove
and add one swipe apart, identical but for a glyph, puts an irreversible spend
within reach of muscle memory — and the bag is the last surface where that
should be possible. Remove is recoverable; add costs money. Adjacent controls
must not carry asymmetric consequences.

**The header states the split, and there is no count badge.** The dot indicator
already reports both how many items exist and which one is showing, so a badge
repeating the number is duplicate information that also squats in the left edge
of the control row. In its place the header says what a bare number cannot:

> 2 in your bag · 3 more available

That makes the seam legible BEFORE the shopper reaches it, which is the only
placement where the information can prevent a mistake rather than explain one.

**Controls sit at the edges of their own row**, prev at the left, next at the
right, indicator centred between them — the `ControlIsland` arrangement, inline.
They are not flanking the card: measured at drawer width (~400px), buttons on
either side of a bag row cost about 70px, which wraps the price and clips the
remove control.

**The segment is announced, not merely shown.** Each card's accessible name
carries which side of the seam it is on ("in your bag" versus "available to
add"), and so does each indicator dot, because a visual distinction that only
exists in the pixels is not a distinction for everyone who has to make this
decision.

**The query is anchored on an OFFER, not a bag line**, and that is what makes
the PDP the same component rather than a second one. `get_offer_siblings`
returns every unit of the product with the caller's own `order_item_id` against
each — null when it is not theirs — so "what is on offer" and "what is mine" are
one answer. A surface that recomputed the second half would be a second bag, and
two bags that disagree is the worst failure this store can have.

The bag drawer keeps its owned cards from the bag view, because that view
carries the price the shopper is actually being charged, and renders only the
null-annotated rows as available. The PDP partitions the same payload both ways.

**The groups arrive WITH the bag.** `get_bag_siblings` returns every group a bag
needs in one query, keyed by the same `product_id` the drawer groups its lines
by, resolved inside `getActiveOrder`'s `Effect.all` beside the items and totals.
Opening a two-product bag issues zero server-action POSTs, measured; one per
stack before. `ProductStack` has no fetch, no effect and no loading state, so
the stacks render complete on first paint rather than growing under the shopper.

### Bag duality is a business rule, and it shapes the sibling query

Pedie is a reseller, not a refurbisher: it sells new, refurbished and for-parts
electronics sourced from its own stock, local deals, imports and affiliates.
That sourcing is what `offer_type` encodes, and an offer is one of four types of
which only two are bagable.

| type        | bag      | why                                                                          |
| ----------- | -------- | ---------------------------------------------------------------------------- |
| `standard`  | in-stock | Pedie holds the unit                                                         |
| `preorder`  | preorder | an import candidate, not yet held; priced with a deposit, shipped on arrival |
| `affiliate` | —        | sold elsewhere                                                               |
| `offsite`   | —        | sold elsewhere                                                               |

The two bags check out independently, so **`get_offer_siblings` returns only
units of the anchor's own offer type**. That is the rule, not an optimisation: a
preorder among an in-stock offer's siblings would put an Add control in the
in-stock bag that silently opens a second bag the shopper never asked for.
Affiliate and offsite carry a NULL `cta`, which is how a surface knows not to
offer them.

Verified: a standard anchor returns 9 units, all `standard`; a preorder anchor
returns 17, all `preorder`. So the drawer cannot cross bags today.

**Who serves the product page.** Not this function. `get_pdp_data` already
returns every variant of a product with every one of its offers, across all four
types — 14 variants and 28 offers for `iphone-15-pro`, measured — so the page
holds strictly more than a widened `get_offer_siblings` could give it. And bag
membership on that page comes from `bagContentsStore`, the offer_id →
order_item_id map already seeded server-side and already read by `add-to-bag`.

So the product page needs NO new query, and the widen-and-compose plan this
section used to prescribe is withdrawn: it would have added a second query
returning a subset of what the page had already fetched. The pitfall it was
guarding against — duplicating a ranking, or shipping rows a surface throws away
— was real; the mistake was assuming both surfaces had to be fed from the same
function. They are fed from different ones because they ask different questions:
the bag asks "what else lands in THIS bag", the product page asks "what is this
product".

### The PDP sibling track (locked 2026-08-03)

**Siblings are not cousins, and the distinction decides the scope.** A sibling
matches on ALL THREE of condition, storage and colour — the same acceptable
256GB Blue Titanium unit, twice, at different prices. A cousin is the blue one
when you are looking at the red. Cousins belong to the variant selector, so a
sibling track that reached across them would duplicate that selector, or defeat
it.

So the track replaces the PRICE STACK and nothing else. The condition chips,
storage chips and colour swatches stay: they move between configurations, which
is a different question from choosing among identical ones.

**What separates siblings is price and the reason for it**, so the card leads
with the price and then prints what justifies it.

**Every card names where its unit comes from**, because one common reason for a
gap is that the cheaper twin is a preorder — four of the ten sibling groups in
the catalogue span offer types. The origin is a badge on each card rather than a
segment boundary: a stack in price order has no seams to draw, and grouping by
destination would fight the ordering that lets a shopper scan for the cheapest.

**The card answers one question: is this the same thing, dearer?** It leads with
the absolute price and the deposit on one line, then prints the box VERBATIM —
`Includes: Cable, Brick` — and badges where the unit comes from. Nothing else.

**No card compares itself to its siblings.** Two earlier passes tried and both
were wrong. `adds Brick` picks a baseline and calls everything else an addition,
which is the page narrating goods it cannot inspect. `+KES 4,900` against the
cheapest reads as arithmetic on the data, but it puts a number on the pain of
paying more when the shopper needs the REASON — already there in the contents
and the origin — and it is the page computing a claim nobody asked for: today a
premium, tomorrow "best value". Both absolute prices are on screen. The shopper
compares.

**THE PAGE DOES NOT WRITE DESCRIPTIONS.** Three rules fell out of one review and
they generalise past this component:

- **Print the filter, do not describe it.** "Same condition, size and color" is
  an equivalence the page cannot verify — a unit differing by a screen protector
  is not "the same color" in any sense that helps. The legend prints the values
  that narrowed the set: `256GB · Blue Titanium · Acceptable`.
- **Say where, never when.** "Ships once imported" exposes an internal process
  and implies Pedie does not know its own timeline. "Ships from abroad" is the
  whole of what is true until the shipping pipeline exists. Arrival dates are
  that pipeline's to promise.
- **Spell it the way the column does.** The field is `color`. Customer copy that
  drifts to `colour` is the writer's voice leaking past the data's.

**A thumbnail, resolved by the DB.** `offer_image_urls` coalesces offer →
variant → product → a generic default, so `images[0]` is never empty and a card
can always show one. Today no offer carries its own image (0 of 85), so siblings
show the same picture: it grounds the card as a physical object rather than
telling them apart. The moment a unit is photographed it becomes the
differentiator, with no change to this component.

**A STACK, AT EVERY COUNT — no carousel here.** One presentation always: a
shopper who met a swipeable strip a moment ago and a stack now reads the
difference as a bug or an experiment. A carousel also charges a tap per unit —
seven cost six pages to cross, measured — for a set that fits happily in a
column.

The stack shows the focused offer with a REAL offer peeking beneath it, clipped
so its price line is legible. That peek is the entry point: a physical "there is
more under here" instead of a line of text asking to be trusted. Tapping it
opens an accordion of the whole set; once open the trigger stands down to
"Showing all n", because leaving the top card up printed the same price twice on
one screen.

Never a popover or a second drawer, at any count. The hook is not leaving the
page you were reading: a shopper deciding between seven units of one
configuration is at the point of conversion, and a new surface is an exit. This
holds for the bag stack too.

**Customer-facing copy.** "This exact unit" was a developer's phrase and
ungrammatical besides; "n to choose from" replaced it and was a shopkeeper's.
The legend is the buyer's —
`2 similar offers · 256GB · Blue Titanium · Acceptable` — and the cards carry
the rest.

**Paginated, and the pages are evened out.** `balancedPageSizes` fixes the page
count from a cap of five and then spreads the set across it, so seven reads 4 +
3 rather than 5 + 2 — a two-item second page looks like leftovers, and the
shopper concludes the good ones were on page one. It opens on the page holding
the unit they are already looking at, not page one.

There is no page-size control, deliberately. Every shopper gets the same shape,
and one fewer thing can be set to something that looks broken.

The slicing is client-side and that is not the front end being clever: the whole
sibling set arrives inside `get_pdp_data`, so a round trip per page would be a
query for rows already in memory — the same mistake as the N round trips killed
in the bag. Which offers exist, and their order, remain entirely the DB's.

**THE STACK NEVER TOUCHES THE BAG.** Clicking a unit does exactly one thing: it
makes that unit the offer the page is about. The buy box's always-visible CTA is
where it is bought, and that CTA is `offer.cta`, resolved by Postgres per offer
type. Two CTAs for one offer is one too many, and the second one was dumber.

A pass that made these cards toggle bag membership was wrong three ways, and the
reasons are worth keeping because each is a general trap:

1. It duplicated a decision the database already makes. `get_pdp_data` emits one
   `cta` per offer — `add_to_bag` for standard and preorder, `external` for an
   affiliate with a `source_url`, `whatsapp` otherwise. A hardcoded checkbox is
   a second CTA system that knows less.
2. It made the front end decide which offers were actionable. An affiliate or
   offsite unit cannot enter a bag, so the obvious patch was to lock those cards
   — which would make them unreachable, and an offer nobody can reach is an
   offer nobody buys. They sell through a link the DB assembles.
3. It put a mutation under every position in a list a shopper is browsing.

**Rows are single-select**, because only one offer can be on display — a radio
question, and answered with the house pattern: `Label` wrapping a
`visuallyHidden` `Radio`, drawn through `:has()`, exactly as the colour swatches
and condition chips do. The primitive supplies the roles, the keyboard arrows
and the checked state; hand-rolling `role="radio"` on buttons re-implements all
three worse.

Base UI does put the real control at `position: fixed; top: 0; left: 0`, which
looks like it should make the browser scroll to it on focus. Measured: picking a
card 760px down the page moves the viewport zero pixels. Worth knowing so the
next reader does not design around it, as one pass did.

**A bagged unit gets a badge and nothing else.** Not a promotion to the top of
the list: price order is the database's, and re-ranking per shopper would hide
the cheapest below the fold and make the same list mean different things to
different people. The bag holds the totals; the badge is only a reminder.

**NOTHING IS EVER DISABLED HERE.** `get_pdp_data` already excludes inactive
offers and sold-out standard ones (`quantity > 0 OR offer_type <> 'standard'`),
so a card that reaches this component is one Postgres says exists. A sold-out
branch in the browser was a second lock on a door the database already holds —
dead code with a test for a state that cannot occur.

**The PDP does not total.** It is the product DISPLAY page: it tells the tale of
one offer, and the DB dictates that offer's price and CTA. Totals happen in the
bag, which is the cart. Blurring the two makes it a c(art)dp.

### No configurator chip is ever inert: the tapped axis wins

A product rarely fills the whole condition × storage × colour grid, so some
combinations do not exist. Treating every axis as a hard constraint produced
chips that looked live and did nothing — measured on the 512GB iPhone 15 Pro,
which has exactly one offer: **all five condition chips were dead**, each
showing a price.

Worse, the price was a second untruth. It was the cheapest of that grade
ANYWHERE in the product, so the SELECTED chip read `Acceptable from KES 77,599`
while the unit actually selected cost `KES 84,499`.

**The rule (`resolve-offer.ts`).** Whatever the shopper just tapped is honoured
absolutely; the others yield in turn until something matches:

```
tap condition C → (C + storage + colour) → (C + storage) → (C)
tap storage   S → (S + condition + colour) → (S + condition) → (S)
tap colour  Col → (Col + condition + storage) → (Col + condition) → (Col)
```

The last rung always lands, so **a dead end is structurally impossible** — and a
property test asserts it across every value from every standing configuration.

**That guarantee has a precondition: every chip is derived from `offers`.**
Derive one from the VARIANTS instead and it breaks, because `get_pdp_data`
returns active variants that carry no active offer, and a chip for one of those
resolves to nothing. The storage chips came from `siblings` and were one
deactivated offer away from being inert again; they now come from `offers` like
the other two. No variant in the catalogue is offer-less today, which is why
nothing looked wrong.

**Colour yields first, then storage, then condition** — the order a shopper asks
in: what condition is it in, what storage, and only then is there another
colour. They will take the colour that is available so long as the grade is what
they expected.

**The consequence to know:** tapping a storage this grade does not come in WILL
move the grade, because the alternative is the dead chip this replaces. The
chips visibly move, so the trade is legible rather than silent.

**Each chip's price is the offer it lands on**, resolved through the same rule
the tap uses, so the number and the tap cannot disagree. It stays a "from"
price: the grade may have dearer units in that same configuration, and the
sibling stack is where those show up.

**THIS IS A SHARED CONTRACT, NOT A WEB DETAIL.** The Flutter app and the
WhatsApp flow read the same catalogue and must resolve identically. It lives in
the client rather than in Postgres only because it needs to know which control
was tapped — a fact about a gesture, not about the goods.

### `sr-only` cannot hide a control that sizes itself

`<Radio className='sr-only' />` reads like it hides the control. It does not,
and it fails silently. `sr-only` and the primitive's own `relative size-4.5` are
separate utilities of equal specificity, so Tailwind resolves the tie by
emission order and the primitive wins: the control stays in flow at full size.
It is invisible either way, so nothing looks broken — it just eats its parent's
layout. In a 32px colour swatch an 18px radio left the colour a 20px strip, and
that shipped.

The primitives take `visuallyHidden`, which REPLACES the geometry instead of
layering over it. `pedie/no-sr-only-control` enforces it.

Same cascade trap as the glass-island chevrons. When a utility and a primitive's
base class touch the same property, assume the primitive wins and check.

### A horizontal scroller is only clipped if EVERY ancestor may shrink

`min-width: auto` is the default automatic minimum size for flex and grid items,
and it means "do not shrink below your content's min-content width". The
min-content width of a horizontal scroller is the whole row of cards laid end to
end, so an ancestor carrying that default silently inflates to fit them all and
the scroller never clips. Nothing looks broken at the scroller; the page just
gains horizontal overflow somewhere above it.

It has bitten twice in this component, at two different levels:

- A `fieldset` wrapper took `min-inline-size: min-content` from the UA sheet and
  grew to 668px inside a 479px column.
- The PDP's right-hand GRID ITEM took `min-width: auto` and sat at 1608px inside
  a 350px grid on a 390px viewport — every card off the page. Fixed with
  `min-w-0` on the grid item.

The `min-w-0` inside the track was necessary and not sufficient; the chain has
to be unbroken. **Measure the ancestor widths rather than eyeballing** — a
screenshot of an overflowing column looks like a slightly cropped card.

### Siblings and cousins, and why the PDP takes only siblings

The words are not interchangeable, and the difference decides each surface's
scope.

- **Siblings** — condition, storage AND colour all match. The only thing left
  between them is price and what justifies it: a screen protector already
  applied, a better battery, in stock rather than waiting on an import.
- **Cousins** — condition and storage match, colour may differ. Other variants
  of the same product.

**The PDP track takes siblings only.** The variant selector directly above it
already offers colour and capacity. A track that reached across colours would
duplicate that selector, or worse, defeat it — the shopper would have two
different controls for one choice, disagreeing. Widening it to "condition must
match, storage or colour may or may not" is chaos, not flexibility.

**The bag may hold the wider set**, because there the question is not "which of
these am I buying" but "what else would you accept" — a bag row groups by
`product_id`. `get_bag_siblings` composes `get_offer_siblings` in SQL and
filters there, so the two surfaces share one definition and neither issues a
second query for what the other already has.

### The bag caps at five and points at the PDP

The drawer painted one carousel item per unit with no limit, so a twenty-unit
product cost twenty pages inside the narrowest surface in the store. Past a
handful **the bag was becoming a product page, badly, in a column half the
width**.

So it stops and hands over. By the time a shopper reaches the bag they have
already compared; what the bag owes them is "you own this" and "you could also
take that" — which is also Pedie's answer to the ordinary cart's quantity
stepper, since no two units here are interchangeable. Wanting to weigh ten units
is wanting the PDP.

**The cap lives in `get_offer_siblings`** (`p_limit`, default 5), so all three
clients agree on the shape of a group and none of them decides what to hide.

**OWNED UNITS ARE NEVER CUT.** The cap spends itself on the available tail only.
A shopper holding six of something sees six, because hiding one would hide money
they are about to pay — so a group legitimately exceeds the cap. Verified on
eph: six owned against a cap of five returns six units, zero available, and the
pointer.

**`more` is an identity, not a URL** — `product_slug` and `sku`. The storefront
has a path, the Flutter app a route, the WhatsApp flow a link; emitting
`/products/...` would bake one client's routing into the catalogue.

It points at **the first unit the cap dropped**: something they have not seen,
on a page whose CTA reads Add rather than Remove. Null exactly when nothing was
dropped, so a client renders the pointer on its presence alone. Verified that it
never resolves to a unit the caller already holds.

**It quotes no count.** The bag's group spans the whole product — cousins and
beyond — while the PDP's own stack is one exact configuration, so a number
promised in the drawer is one the destination cannot honour. "See all options"
is true; "+5 more" is not.

The pointer is a slide but not a unit, which the indicator has to know: counting
it made the last dot announce "available unit 4 of 3".

### Checkout belongs to the bag, and only to the bag

A product page never checks out. The path is **open bag → bag → checkout**,
including from the PDP sibling track and its expanded list, neither of which
carries a checkout control.

The reason is that checkout needs the WHOLE bag — every product, its totals,
shipping and discounts — and a product page knows one product. A checkout
control there either lies about what is being paid for or quietly pulls in items
the shopper had forgotten, at the worst possible moment. A product page may say
what it knows ("3 of these in your bag") and hand off; the bag says what is
owed.

**The remaining UX question, unresolved:** on a product page showing both types,
adding a preorder when an in-stock bag already exists creates a second bag. The
shopper must know that BEFORE they tap, not from a toast afterwards. The
segmented track already has the machinery — a seam per destination rather than
one, with the header naming each ("2 in your bag · 3 more in stock" / "Preorder
· 4 more, ships on import") — and a preorder card already differs visibly,
because it shows a deposit rather than a full price. Decide it when the surface
is built.

### Accordion: not around each UNIT, fine around a SECTION

The distinction is what the disclosure wraps, not which surface it is on.

**No, around each unit in the bag drawer.** A disclosure per unit inside a
fixed-height track pushed content down and painted over the subtotal. A
fixed-height carousel removes that bug _class_ rather than fixing an instance,
and it is still what each product's units use.

**Yes, around each BAG SECTION.** The per-bag-type collapse is an `Accordion`.
The warning above was read for years as "no accordion in the drawer at all",
which is wider than the bug: measured, the drawer body is
`min-h-0 flex-1 overflow-y-auto` and the subtotal sits inside that scroller, so
a section expanding scrolls rather than covering anything. Verified in both
viewports with the subtotal, deposit and checkout control all visible below the
open panel.

**Yes, on the PDP**, where the page can grow. `@coss/accordion` (Base UI) now
backs the sibling stack: the stack is its trigger and the paginated list its
panel. Vendored unpatched, so no `pedie:` marker is needed — but that also means
it must stay unpatched, and anything it cannot do belongs in the caller.

Its own test pins only the contract callers depend on: `aria-expanded` on the
trigger, the panel absent until opened, the panel labelled by its trigger, one
item open at a time, and a disabled trigger staying shut.

**Every hand-rolled disclosure now uses it.** Two went in the same pass:

- `mobile-drawer`'s category list was a `Button` wearing `h-auto p-0` with
  `useState` and a framer-motion height animation. It is now an `Accordion`, so
  the motion and tokens come from the primitive and the drawer's "one category
  open at a time" is expressed as the controlled `value` rather than
  bookkeeping.
- The footer's mobile columns were a native `<details>`. **Only the disclosure
  moved to the client**: `FooterGroup` is its own client component so
  `footer.tsx` stays a server component — importing `Accordion` there would push
  four static link lists, the brand plate and the payment marks across the
  boundary to hydrate for one chevron. Each column is its own `Accordion` root,
  because `<details>` let a shopper open Help and Shop together and a shared
  root would close one to open the other.

`pedie/no-button-as-container` and `pedie/no-native-disclosure` are the two
rules that were flagging these; both files are now clean.

The eph dataset has one category and no children, so the drawer's disclosure
branch cannot be reached in a browser there. Its behaviour is pinned in
`mobile-drawer.test.tsx` instead — which is also the file the guard baseline was
missing, so the debt went down rather than sideways.

### Autoplay is hero-only

The hero is decorative: nothing in it is a target you are trying to hit. The bag
and PDP carousels contain interaction targets (remove, select, add), and
auto-advancing moves the thing under the user's cursor mid-reach. `canAutoplay`
is already `autoplay && !reducedMotion`, so a reduced-motion visitor gets a
static hero — which is the case that makes always-visible controls mandatory
rather than decorative.

### Peek is the stack cue

The track is already `flex snap-x snap-mandatory overflow-x-auto` and
`CarouselItem` takes its width from the caller, so peek is `w-full` becoming
`w-[88%]` at the call site. Width is layout, so it stays caller-side.

Peek does two jobs at once. Buttons and dots are _symbols_ that say more exists;
peek is _content_ that shows what. And a peeking second card **is** the stack
cue, which retires the two absolutely-positioned ghost `div`s in `product-stack`
whose mis-anchoring is what painted over the subtotal. Keep the count `Badge`:
peek says there is more, the badge says how many. Expand-on-hover is scrapped.

Two traps for whoever implements it: at 320px a `w-[88%]` item leaves roughly
40px of peek, so measure before committing to a percentage; and `snap-mandatory`
plus peek needs `scroll-padding-inline-end` or the final item will not snap
flush.

### The transition is the scroll

Scroll-snap moves the track, so **smooth scrolling IS the slide animation**.
`CarouselTrack` carries `scroll-smooth motion-reduce:scroll-auto`, which covers
programmatic `goTo` and autoplay alike, and makes the jump instant for a visitor
who asked for less movement.

Nothing is layered on top. The reverted hero drove slides with `AnimatePresence`
plus a `motion` drag, and reintroducing that here would fight the scroll
position the index is read from — the two would disagree about which slide is
showing, which is the exact bug scroll-snap was adopted to prevent. Content
choreography inside a slide (`fadeInUp` on the card) is unaffected; that is a
different layer.

### Autoplay pauses on the ROOT, not the track

Pause-on-interaction lives on the `Carousel` root, which wraps the track _and_
the controls. The root is the only element that contains both, and the controls
float outside the track: scoped to the track, moving the pointer from the
artwork onto the island fires `pointerleave` and **resumes** autoplay exactly as
the visitor reaches for a control, and keyboard focus on those controls never
pauses it at all.

A manual pause stays sticky — leaving the carousel only resumes a slideshow that
the carousel itself paused.

### Glass is overlay-only

Glass survives in exactly one place: content floating **over** other content.
The hero's `ControlIsland` is that place. The earlier `glass-dock` was built
because three surfaces _looked_ alike in different contexts, which was a
coincidence rather than a shared abstraction, and the result was one component
serving three unrelated jobs.

### Per consumer

|            | Hero                         | Bag picker        | PDP siblings         |
| ---------- | ---------------------------- | ----------------- | -------------------- |
| Controls   | Buttons A in `ControlIsland` | Buttons B, inline | Buttons B, inline    |
| Indicator  | in the island, overlay       | inline            | inline               |
| Play/pause | yes                          | no                | no                   |
| Autoplay   | yes                          | no                | no                   |
| Peek       | no (slides are full-bleed)   | yes               | yes                  |
| Expansion  | n/a                          | inline carousel   | popover ≥md / drawer |
| Segments   | one                          | owned + available | one                  |

### `ControlIsland` is always visible, and quietly

The island rests at reduced opacity and comes up on hover OR focus-within, and
hiding it outright is not available. `opacity-0` removes nothing from the tab
order, so a hidden island puts invisible controls in a keyboard user's path; and
the hero autoplays on a 6s timer, which under WCAG 2.2.2 requires an available
pause mechanism — behind hover, that control exists for pointer users and
effectively does not for anyone else. `pedie/no-hover-reveal` enforces this.

The island is therefore **always present, at reduced emphasis, elevating on
`hover` or `focus-within`**. That keeps the artwork leading (what hide-on-hover
was protecting) without making the controls a secret.

**Buttons B are consequently dropped from the hero.** Their stated purpose was
to be a visible cue while the island was hidden; once it is always visible, a
second prev/next pair is duplicate chrome that doubles the tab stops for the
same action.

## Squatters

`src/components/ui` is reserved for primitives. These are not primitives, and
they are **deliberately not banned yet** because each needs a design decision
first. Recording them so they are not mistaken for oversights, and so nobody
bans them prematurely.

| File             | What it actually is                           | Expected fate                          |
| ---------------- | --------------------------------------------- | -------------------------------------- |
| `glass-dock`     | three unrelated jobs in one component         | **evicted to `_account`** (2026-08-02) |
| `user-anchor`    | one avatar button in a glass circle           | **evicted to `_account`** (2026-08-02) |
| `brand-logos`    | M-Pesa / PayPal marks, brand-locked colours   | `BrandMark` particle                   |
| `card-shell`     | a card wrapper predating the `Card` primitive | fold into `Card`                       |
| `list-tile`      | a row layout                                  | particle, or delete                    |
| `logo`           | the Pedie wordmark                            | first-party, may simply stay           |
| `overlay`        | a backdrop predating the vendored overlays    | fold into `Dialog`/`Drawer`            |
| `step-indicator` | checkout progress                             | `Stepper` particle                     |
| `identicon`      | deterministic avatar                          | **stays** — genuinely shared           |
| `theme-toggle`   | uses `next-themes`, not a primitive           | undecided                              |

`AnimatedTabSlider` (in `particles/`) is a **Tabs imposter**, not an island
consumer: it renders `role="tablist"` / `role="tab"` / `aria-selected` with
arrow-key handling, and `Tabs` is already vendored. Its consumers
(`auth-portal`, `tech-essentials-tabs`) move to coss `Tabs`. That is separate
work and has nothing to do with the carousel.

**No compat shims.** When a squatter is replaced its file is deleted, and its
consumers are updated in the same change. No re-exports, no aliases.

## Deferments

- **First-party particles (coss has no equivalent — build in Group F).**
  `PillDock` (translucent pill + buttons + page indicators; consumers are the
  hero carousel controls and the account tabs dock), `Stepper` (checkout flow —
  there is no stepper anywhere in the registry), `Gallery` (PDP images +
  lightbox; nearest is `p-dialog-5`), `ProductCard`, `BagLineItem` (including
  the grouped multi-unit stack, built as an **Accordion**), `FilterSidebar`,
  `PriceDisplay`, `BrandMark` (M-Pesa / PayPal, brand-locked colours).
- **`RAISE LOG` for the two bag migrations.** `bun guards` reports four unlogged
  `RAISE EXCEPTION`s in `20260728035737` and `20260729155328`. Both are already
  applied to prod, and migrations are forward-only, so the Principle-13 logging
  lands as a **new** forward migration, not an edit to history.
- **Emails stay literal.** `src/emails/**` keeps hex and its own `theme.ts`:
  mail clients support neither CSS custom properties nor our primitives. It is
  exempt from the token collapse and from the imposter rules by design.

---

## Corrected plan (locked 2026-07-31, supersedes every plan below)

### Why the first attempt failed

One failure mode, repeated: **a primitive was used as something it is not, then
fought with `className`.**

- `Radio` was used as a **card**. The coss `Radio` renders a fixed-size dot and
  its own `Indicator` as its only child, so every caller child was discarded.
  The PDP lost its condition labels, its per-condition prices and its colour
  swatches. `a5273a4`'s own `RadioGroupItem` had been _more_ capable — it
  branched on `children`, rendering rich children as a card and bare as a dot.
- `Button` was used as a **card container** in `product-stack`. The Button base
  carries `whitespace-nowrap`, which the call-site never overrode, so the
  grouped bag row could not wrap, overflowed the drawer and painted over the
  subtotal.
- `Button` was used as a **brand button** in `paypal-payment` with fourteen
  utility classes, beside a hand-rolled banner duplicating the feedback the
  Button's own `loading` prop already provides.

The root cause was **process, not taste**: primitives were adopted verbatim and
call-sites re-pointed without checking that the existing composition still
rendered. Nothing caught it. The guards in §Guards close that hole.

A second, independent problem was mistaken for migration damage: `globals.css`
was never assimilated. Three palettes coexist, `--color-border` has four
competing definitions, `--ring` is 100% emerald, and dark `--popover` sits ~5%
off a pure-black canvas. That is why outlines shouted, toasts looked transparent
and the glass dock read as a grey slab. None of it was in the coss commits, so
reverting alone would not have fixed any of it.

### Locked token decisions

| Decision       | Value                                                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Focus ring     | emerald at ~50% alpha (coss convention `ring-ring/50`)                                                                                          |
| Dark elevation | stepped ramp: `#000` canvas, `#0d0f0e` card, `#16181a` popover, `#1e2022` overlay                                                               |
| Radii          | **Pedie's premium scale stays** (card 24, section 40, input 16, pill full). coss's `0.75rem` is not adopted                                     |
| Glass          | kept, but promoted from a utility soup to the `PillDock` **particle**                                                                           |
| Motion         | **CSS transitions for primitive `data-state`** (enter/exit), `motion.ts` for content choreography. Base UI cannot be driven by framer for state |
| Icons          | dual library: Tabler for app code, Lucide for vendored primitives                                                                               |

**Two icon libraries, by policy.** `@tabler/icons-react` is used by our own code
(85 distinct icons across 89 files). `lucide-react` ships inside the 11 vendored
coss primitives and is kept as-is, because rewriting their chrome glyphs would
forfeit `--overwrite` on every future install.

The two libraries are **geometrically identical**: both default to a 24 grid,
`viewBox "0 0 24 24"`, `fill none`, `stroke currentColor`, `stroke-width 2` and
round caps and joins, verified from their shipped `defaultAttributes`. So mixing
them produces no visual inconsistency. Only Tabler's `*Filled` variants
(play/pause, star, moon, shield) differ, and those are a style choice.

`globals.css` sizes and strokes both via `.tabler-icon, .lucide` with the same
`:not()` guard, so an unsized icon from either library renders at 1em.
`components.json` sets `iconLibrary: "lucide"` because the CLI applies that
mapping only to shadcn's own registry; the `@coss` registry stays Lucide
regardless of this setting, so pointing it at Tabler actively manufactured the
inconsistency it looked like it prevented.

`no-restricted-imports` bans `lucide-react` in app code but is scoped off for
`components/ui/**` (`.oxlintrc.jsonc` line ~465), so the vendored chrome is
permitted exactly where it belongs and nowhere else.

A consolidation pass toward Tabler everywhere is proposed for after all
particles have landed. When Lucide falls short (brand glyphs, filled variants,
the ~29 concepts it draws differently or not at all), Tabler is the sanctioned
fallback.

### Adopting a primitive (checklist)

Ordered, because steps 1–3 each fail _silently_ when skipped.

1. **Check the name for a collision.** `--overwrite` replaces
   `src/components/ui/<name>.tsx` with no warning. `slider.tsx` held
   `AnimatedTabSlider` — a Tabs imposter, not a slider — and would have been
   destroyed. Diff our exports against the registry item's first. Note the
   registry INDEX (`/ui/r/registry.json`, 568 items) carries only paths, so
   contents must come from the per-item `/ui/r/<name>.json`.
2. **Port whatever the CSS wormhole swallowed.** `components.json` points
   `tailwind.css` at the unimported `shadcn-sinkhole.css` so upstream can never
   overwrite our palette — but it swallows `cssVars`/`css` payloads the
   primitive genuinely needs too. Read the sinkhole diff after every install. So
   far: `--animate-skeleton` + `@keyframes skeleton`, four `--animate-toast-*` +
   their keyframes, `--animate-caret-blink` (otp-field), and
   `@custom-variant dark (&:is(.dark *))`. Skipping this ships a primitive that
   is type-clean, renders, and never animates.
3. **Re-apply the `pedie:`-marked patches.**
   `grep -rn "pedie:" src/components/ui` finds them: the
   `exactOptionalPropertyTypes` widenings in `toast.tsx`, `input.tsx` and
   `input-group.tsx`, and the `buttonVariants` split out of `button.tsx`.
4. **Run the gates.** `bun types`, `bun test`, `bun guards`, `bun lint`, plus
   `md5sum src/app/globals.css` before/after — it must not change.
5. **Load a page.** Types and unit tests cannot see the RSC boundary; see
   `buttonVariants` below.

Never install the `registry:style` items (`style`, `colors-neutral`): they would
set `--radius: 0.625rem` and a neutral primary, overwriting our scale and brand.
`@coss/ui` is a safe meta-item (no files, no cssVars) but pulls all 54
primitives — avoid it, because unused primitives are unpaid surface the
colocated-test ratchet correctly bills us for.

### Findings that cost real debugging (2026-07-31)

- **`@custom-variant dark` is load-bearing.** Tailwind v4's stock `dark:`
  compiles to `@media (prefers-color-scheme: dark)`, but our theming is
  class-based (`next-themes`). Without the custom variant in globals.css, every
  `dark:` utility in the 20 vendored primitives keys off the visitor's OS rather
  than the app's theme. `Skeleton` carries `dark:[--skeleton-highlight:…/4%]`
  against a light default of 64%, so a mismatched OS turns its shimmer into a
  white flash.
- **`--color-X-foreground` means the opposite of the shadcn reading.** coss
  hardcodes `text-white` on its two solid surfaces and reserves `-foreground`
  for _tinted_ ones (`bg-success/8 text-success-foreground`), plus
  `destructive-outline`, which puts `text-destructive-foreground` on
  `bg-popover`. So `-foreground` is a READABLE TEXT SHADE of the colour (the 700
  stop in light, 300 in dark), not the contrast colour for the solid fill. A
  near-white or near-black value renders every tinted tone as a blank chip:
  white on an 8% red tint over white, `#06210a` on a 16% green tint over black.
- **The radius scale was never wired.** `--radius` existed but nothing derived
  `--radius-sm/md/lg/xl` from it, so coss's controls (all `rounded-lg`) rendered
  at Tailwind's stock 8px instead of DESIGN.md's 16px. Now derived from the
  single knob. This is the concrete mechanism behind "the migration lost the
  premium feel".
- **`buttonVariants` cannot be called from a Server Component.** coss's
  `button.tsx` is `"use client"` (Base UI's `useRender` is a hook), and Next
  marks _every_ export of a client module as a client reference — including a
  pure `cva` function. Eleven server components styling a `<Link>` threw at
  request time. `tsc` was clean and 302 tests passed; only a rendered page
  caught it. Style tokens now live in `button-variants.ts`, which is the correct
  factoring: a class-name table has no client dependency, only the component
  does.
- **`guards.ts` crashed on a staged rename.** `git ls-files --cached` reads the
  index, which still names a path that `git mv` staged as deleted; the guard
  then ENOENT'd on it. Non-existent paths are filtered at the source now.
- **The CLI cannot resolve bare path aliases.** It created literal
  `./@components/` and `./@hooks/` directories. `tsconfig.json` needs a bare
  mapping (`"@hooks": ["./src/hooks"]`) beside the wildcard.

### Particle-to-surface map

Resolution ladder, unchanged: **coss particle → coss primitive → Base UI
styled-to-match → first-party (last resort)**.

| Surface                    | Particle                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------- |
| PDP condition / storage    | `p-radio-group-4` (card style) — the fix the first attempt should have reached for |
| PDP colour swatches        | `p-radio-group-6` (image cards)                                                    |
| elpida orders table        | `p-table-8` (CardFrame + TanStack + sort + pagination)                             |
| order status tabs          | `p-tabs-10` (count badges)                                                         |
| status badges              | `p-badge-16/17/18` (dot + tone)                                                    |
| status write control       | `p-select-14` (coloured-dot select)                                                |
| search field + suggestions | `p-input-group-23` + `p-autocomplete-12` (async, debounced)                        |
| command palette            | `p-command-1`                                                                      |
| price facet                | `p-slider-7` (range)                                                               |
| category facets            | `p-checkbox-group-3/4` (nested parents)                                            |
| active filter chips        | `p-badge-20` (removable)                                                           |
| catalog paging             | `p-pagination-3`                                                                   |
| bag quantity               | `p-number-field-7`                                                                 |
| coupon input               | `p-group-20` (input + inline button)                                               |
| add-to-bag feedback        | `p-toast-5` (promise: pending → success/error)                                     |
| signup password            | `p-input-group-26` (strength + toggle)                                             |
| signin password            | `p-input-9` (toggle only)                                                          |
| empty states               | `p-empty-1`                                                                        |
| skeletons                  | `p-skeleton-1/2` — replaces all 49 hand-rolled `animate-pulse` blocks              |
| bag + filter sheets        | `p-drawer-12` (Dialog on desktop, Drawer on mobile)                                |
| breadcrumbs                | `p-breadcrumb-1/3`                                                                 |

Gaps are listed in §Deferments and become first-party particles in Group F.

### Group scoping

Each group is independently shippable and ends green. **No group starts before
its predecessor is signed off**, because each one is the substrate for the next.

- **Group A — tokens.** Collapse `globals.css` to one token set: delete the
  `.elpida` / `.dark .elpida` bridge, apply the ring alpha and the dark
  elevation ramp, keep the premium radii, condition hues, brand colours and
  ramps. Rewrite the six storefront files still on legacy colour names
  (`auth-portal`, `condition-badge`, `grading-explainer`, `_account/dock`,
  `app/layout`, `step-indicator`). `src/emails/**` is excluded. Nothing visual
  is judged before this lands, because every primitive reads these values.
- **Group B — icons. DONE.** All 83 distinct `Tb*` icons verified against the
  6167 filenames in `@tabler/icons-react` before touching anything — every one
  mapped, zero missing. Codemod renamed 413 identifiers across 89 files using
  that verified map (never a blanket `Tb`→`Icon`), repointed the module, and
  swapped `react-icons`' `IconType` for Tabler's exported `Icon`. `react-icons`
  is removed from `package.json` and banned in `.oxlintrc.jsonc`.

  **The size trap.** Tabler defaults to 24px where react-icons used 1em, so a
  naive swap grows every unsized icon. `globals.css` sets `1em` for
  `.tabler-icon`, but the rule is guarded by
  `:not([class*="size-"]):not([class*="h-"]):not([class*="w-"])`: a plain
  `.tabler-icon { width: 1em }` in `@layer base` does **not** lose to the
  `size-*` utilities the way layer order implies — measured, it won, rendering
  `h-[18px]` at 16px. Guarding by absence sidesteps the cascade entirely.
  Verified: an unsized icon renders 16px, never the libraries' stock 24px.

  **Pre-existing finding for Group C.** `badge.tsx` and `button.tsx` carry
  _unguarded_ `[&_svg]:size-3` / `[&_svg]:size-4`, which compile to
  `.parent svg` (specificity 0,1,1) and therefore silently outrank any `size-*`
  a caller puts on the icon itself. Library-independent — CSS beats an SVG
  presentation attribute either way — so it is not migration fallout, but those
  two rules should be guarded like the Button's other `[&_svg]` rules already
  are.

- **Groups C+D — particles first, primitives arrive with them.** Reversed from
  the original order, because a particle declares its primitives in
  `registryDependencies` and the CLI installs them for you. Working
  primitive-first means guessing what a particle will need; working
  particle-first means the primitive arrives already shaped for its consumer.

  **The workflow, verified on `p-radio-group-4`:**

  1. `bunx --bun shadcn@latest add @coss/<particle> --overwrite --yes`. It pulls
     the particle's `registryDependencies` (its primitives), rewrites imports to
     our aliases (`@/registry/default/lib/utils` → `@utils/cn`,
     `@/registry/default/ui/label` → `@components/ui/label`), and leaves
     `globals.css` untouched — the `components.json` `tailwind.css` wormhole
     points theme CSS at `src/app/shadcn-sinkhole.css`, which is never imported.
     **Verify the `globals.css` hash before and after anyway.**
  2. **Read the installed primitive against ours** and adopt coss's structure.
     coss is authoritative; our version is what needs rewriting, not theirs.
  3. **Read the particle as a PATTERN, not a product.** Its content is
     placeholder ("Email" / "SMS"); ours carries real data. Apply the pattern to
     the real component, then delete the scaffold. Only genuinely reusable
     particles get built as files, and they live in `src/components/particles/`
     — never in `components/ui`, which is reserved for primitives.
  4. **Colocated test asserting the composition survives** — the gate the first
     attempt lacked. See `radio-group.test.tsx`.

  **CORRECTION to an earlier recommendation in this doc's history.** The fix for
  the emptied PDP is _not_ "extend `Radio` with a card variant that renders
  children", which is what was proposed before reading the registry. coss's
  actual answer needs **no primitive change at all**: the card is a `Label`
  WRAPPING a bare `Radio`, and the selected look comes from `has-data-checked:`
  (CSS `:has()`) on that Label. The primitive was always right; the composition
  was wrong. Our reverted `RadioGroupItem` had invented children-branching to
  work around a problem that only existed because of the wrong composition.

  Two traps found while doing it, both now in the code as comments: the Radio
  renders `span[role="radio"]` with `aria-checked` (no `value` attribute, so
  test probes must use the role/aria, not `[value]`); and coss's `RadioGroup`
  base is `flex flex-col`, which `flex-wrap` does **not** override — different
  CSS properties, so tailwind-merge keeps both and the column direction wins.
  Say `flex-row` explicitly for a wrapping row.

- **Group E — imposter sweep.** Drive the five imposter rules to zero: 49
  skeletons, 19 stretched Buttons, 18 inline badges, 13 inline alerts, 11
  stripped Buttons.
- **Group F — first-party particles.** Build the §Deferments gaps, `PillDock`
  first (it unblocks both the hero carousel and the account tabs dock).
- **Group G — route sweep.** `(auth)` → `(checkout)` → `_account` → `(store)` →
  `(elpida)` verify.
- **Group H — final.** Zero legacy/glass/imposter findings, `react-icons`
  removed, `ui/` holds only primitives, visual sign-off per surface against the
  pre-migration reference deploy.

### Guards

`components/ui/**` is **reserved for primitives** — it is the one place allowed
to build these patterns from scratch, including any colocated tests beside a
primitive. Everywhere else, five rules in `scripts/oxlint-plugin-pedie.ts` make
the imposters that caused this mess impossible to reintroduce quietly:

| Rule                           | Catches                                                                  |
| ------------------------------ | ------------------------------------------------------------------------ |
| `pedie/no-inline-alert`        | status-tinted element standing in for `Alert`                            |
| `pedie/no-inline-badge`        | rounded + small-text + filled element standing in for `Badge`            |
| `pedie/no-inline-skeleton`     | `animate-pulse` standing in for `Skeleton`                               |
| `pedie/no-stretched-button`    | `w-full`/`flex-1` on a Button (buttons size to content)                  |
| `pedie/no-button-as-container` | `h-auto`/`p-0`/`block` dismantling a Button instead of picking a variant |

`react/forbid-elements` additionally bans native `details`, `summary` and
`dialog`. `src/emails/**` is exempt from all of them.

The lint report **is** the migration worklist: CI is advisory by design, so each
group closes its own findings rather than the whole board going red at once.

---

## coss migration plan (locked 2026-07-29, supersedes §Full migration plan)

**Goal:** the branch ends with pedie fully on **coss ui** primitives and
particles, themed to Pedie's DESIGN.md token contract; the `.elpida` bridge
assimilated into one token set; the legacy palette + glass system deleted; zero
`banned-*` importers remaining; every UI-authoring file in the repo accounted
for by the resolution ladder.

### Source of truth (locked)

1. **coss ui** (`https://coss.com/ui/docs`, registry `@coss/*`) — the official
   Cal.com design system, built on `@base-ui/react` v1 (our locked headless
   system), copy-paste ethos. **The primitives are final**: their structure,
   behavior, and composition contracts are authoritative.
2. **Base UI** (`https://base-ui.com/react/components`) — for primitives coss
   does not cover, styled to match coss conventions.
3. **shadcn/ui docs** (`https://ui.shadcn.com/docs/components`) — reference
   only; coss intentionally mirrors the shadcn API surface.
4. **Tokens:** DESIGN.md + `globals.css` remain the palette lock. coss's
   reference theme CSS lands in the **sinkhole** (`src/app/shadcn-sinkhole.css`,
   unimported) and is never imported; we adopt their **structure, radii, and
   geometry**, not their color values.

### Directives

1. **Resolution ladder (strict priority):** for every UI need — ① coss
   **particle** (pre-assembled pattern) → ② coss **primitive** → ③
   `@base-ui/react` styled to match coss → ④ custom (last resort, composed from
   the above).
2. **Particles adopted wholesale.** coss particles are opinionated compositions
   (auth forms, tables, date pickers, menus) — adopt them as units, themed to
   our tokens; do not break them apart to re-impose Pedie layout. (Storefront
   information architecture stays Pedie's; the _pattern_ internals are coss's.)
3. **Primitives are final — callers never modify inline.** A caller that needs
   something a primitive lacks extends the primitive with a new variant/prop
   (cva), or composes; it never overrides the primitive's internals at the call
   site. Lint-enforced alongside the existing no-inline-primitives rule.
4. **Icons:** `react-icons/tb` only (never `@tabler/icons-react`, never lucide).
   First-class children with `data-icon` placement.
5. **Radii adopted from coss:** their radius scale replaces the Maia defaults in
   DESIGN.md (DESIGN.md §Shape & Radius is amended accordingly — see its
   [2026-07-29] entry). Applied **consistently per pattern**: e.g. desktop
   left/right sheets use coss's inset-with-rounded-corners treatment
   (`@coss/p-sheet-2`, sheet-with-inset); mobile sheets always open from the
   bottom. Granular tuning per component as each lands — leave each component
   better than found.
6. **CLI:** `bunx --bun shadcn@latest add @coss/...` with `components.json`
   `tailwind.css` pointed at the sinkhole. `git diff src/app/globals.css` must
   be empty after every CLI run — verify each time.
7. **Glass is banned:** `glass`/`glass-search`/`glass-depth` utilities,
   `GlassDock`, `GlassDrawer`, `Overlay`, `glass-popout` all die. Replacements:
   coss Sheet (drawers), Dialog (popouts), Popover (dock menus). Translucency
   only where coss's own pattern applies it (transient overlays), never as a
   Pedie-branded glass system.
8. **CTA labels:** terse imperative action words — "Save", not "Save to orders"
   (DESIGN.md).
9. **Ban-first lint-hunt:** each imposter renamed `banned-<name>.tsx` and all
   call-sites rewritten to the `banned-*` path _first_; the lit import surface
   guides the hunt. A `banned-*` import is never added to new code.
10. **Component-by-component:** one primitive/particle at a time, fully landed
    (template swap + call-sites + tests + gate + screenshot) before the next. No
    big-bang.
11. **Visual review loop:** Playwright screenshots (1440×900, light + dark) per
    key surface, held in `/tmp` (never committed). The user greenlights commits
    from the visuals.
12. **Commits:** per group, per `.agents/skills/commit/SKILL.md` — lowercase
    `prefix: subject`, no emojis, never `--no-verify`.
13. **Non-primitive relocation:** `ui/` holds canonical primitives only;
    brand/asset components (`logo`, `brand-logos`) move to
    `(store)/_components/`.
14. **AGENTS.md strict rules apply throughout** (three-layer import map, no
    inline primitives/motion, no raw hex, zero aliasing, YAGNI).

### The groups (execution order; nothing left unturned)

**GROUP A — Full UI-authoring scan (no code changes).** Sweep every file that
authors UI — all ~168 route TSX + domain `_components` + `components/ui` — and
record per file: inline `<button>`/`<a>`/`<input>` violations, hand-rolled
dropdown/modal/tab/menu imposters (user-menu-style), `space-x/y-*`, raw hex,
`animate-pulse` skeletons, `w-full` buttons, glass usage, legacy `ink`/
`surface` tokens. Output: the authoritative per-file violation inventory that
feeds groups B–G. Also updates this doc + DESIGN.md (done in the same pass).

**GROUP B — coss primitives (replace-in-place).** The 14 existing `ui/*`
(button, badge, card, input, textarea, checkbox, radio-group, select, label,
field, input-group, alert, table, separator) verified/replaced with their
`@coss/ui` counterparts on our tokens; Pedie variant extensions kept as cva
variants (badge lifecycle tones). Separator first (retires the last `@radix-ui`
dep). Ban-first per file.

**GROUP C — coss primitives (new).** sheet, dialog, popover, tabs, toggle,
toggle-group, empty, skeleton, spinner, avatar, tooltip — each kills its
imposter (glass-drawer→sheet, glass-popout→dialog, glass-dock→popover,
slider→tabs, identicon→avatar, theme-toggle→toggle…). Sheet treatment per
directive 5 (desktop inset/rounded, mobile bottom).

**GROUP D — coss particles (wholesale).** Domain compositions mapped to
particles: auth forms (signin/signup/inline-sign-in), checkout forms
(contact/shipping/payment), data tables (elpida orders), menus (user-anchor,
account dock), steppers (checkout-flow, status-timeline), empty states,
notifications. Non-matches fall to ladder rungs ②–③.

##### Particle placement map (re-locked 2026-07-30 after full catalog study)

Replaces the 2026-07-29 quick map (which pattern-matched five pasted particles
and missed real matches — e.g. the password inputs). All 500 particles in the
registry index were enumerated and the relevant ~250 sources read. Every
particle imports lucide — icons swap to `react-icons/tb` on adoption (law).

**Priority placements:**

| Particle           | What it contains (from source)                                               | Pedie surface                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `p-input-group-26` | password input + visibility toggle + strength meter + requirements checklist | **signup-form** (full strength guidance for a new password)                                                   |
| `p-input-9`        | password input + visibility toggle only                                      | **signin-form**, **inline-sign-in** (toggle, no meter)                                                        |
| `p-group-23`       | filter label + combobox multi-select + search + removable X chips            | **store filter bar** (replaces active-filters + filter-section + search-bar cluster)                          |
| `p-badge-20`       | single removable badge chip (inline X)                                       | individual **active-filter** pills                                                                            |
| `p-input-group-20` | search input with icon                                                       | **search-bar** base (or `p-autocomplete-1` for results dropdown)                                              |
| `p-collapsible-1`  | chevron trigger + collapsible panel                                          | **filter-section** disclosure                                                                                 |
| `p-tabs-10`        | tabs with inline count badges                                                | **shop filter tabs**, **elpida orders status tabs**                                                           |
| `p-tabs-12`        | icon-only tabs with badge overlay                                            | **header nav** pattern reference                                                                              |
| `p-badge-13`       | rounded numeric badge                                                        | **bag icon count**                                                                                            |
| `p-badge-16/17/18` | outline status badges with colored dot                                       | **condition badges**, order status                                                                            |
| `p-badge-11`       | badge with inline icon (✓ Verified)                                          | trust signals (✓ inspected)                                                                                   |
| `p-button-32`      | button with inline count badge                                               | **bag button** variant                                                                                        |
| `p-drawer-1`       | bottom drawer with handle bar                                                | **mobile sheets** (all mobile sheets open from bottom, law)                                                   |
| `p-drawer-11`      | left menu drawer                                                             | **mobile-drawer** (nav)                                                                                       |
| `p-sheet-2`        | desktop sheet with inset rounded corners                                     | **desktop sheets** (bag-drawer, filters); compose with p-drawer-1 via the `p-drawer-12` useMediaQuery pattern |
| `p-dialog-1/2/3`   | form dialog / menu-triggered / nested                                        | **glass-popout**, **sibling-picker**                                                                          |
| `p-toast-2/4/5`    | semantic toasts + undo action + promise                                      | **toaster** (replaces the hand-rolled one)                                                                    |
| `p-empty-1`        | icon + title + description + actions                                         | **catalog-grid** empty state                                                                                  |
| `p-table-8`        | CardFrame + TanStack Table + sorting + pagination                            | **elpida orders table** (with p-tabs-10 above)                                                                |
| `p-card-2/3`       | auth card (email + password + submit)                                        | **auth-portal**, signin/signup shells                                                                         |
| `p-form-2`         | zod client-validation form pattern                                           | **checkout forms**, profile-form                                                                              |
| `p-group-20`       | input + inline text button                                                   | **coupon-input** (input + Apply)                                                                              |
| `p-group-17`       | input + text suffix                                                          | **mpesa-payment** (+254 prefix adaptation)                                                                    |
| `p-popover-3`      | avatar + profile + notification popovers                                     | **user-anchor**, account **dock**                                                                             |
| `p-breadcrumb-1/3` | breadcrumb with menu / home icon                                             | **breadcrumbs**                                                                                               |
| `p-skeleton-1/2`   | avatar + text skeleton rows                                                  | the 11 `*-skeleton.tsx` files                                                                                 |
| `p-switch-1`       | switch + label                                                               | **theme-toggle** (candidate vs toggle)                                                                        |

**No particle exists (custom composition from primitives, last resort):**
checkout-flow **stepper** (no stepper in the whole catalog — compose
tabs+button+progress), payment-recovery, paypal-payment, hero-banner,
category-nav, countdown-timer, image-gallery lightbox (nearest `p-dialog-5`),
order-summary, order-detail, topbar, sidebar (use `@coss/sidebar` primitive),
recent-orders list, settings panel, logo/brand-logos (assets).

**GROUP E — Base UI styled-to-match.** Whatever coss lacks (calendar/date,
accordion variants, combobox/command if needed) styled directly on
`@base-ui/react` to coss conventions.

**GROUP F — globals.css assimilation.** Fold the `.elpida` bridge into
`@theme`/`.dark`; delete legacy palette sections 1–2 + the three glass
utilities; coss radius scale into the token layer. One token set — coss
structure, Pedie values. The visible rebrand moment.

**GROUP G — route migration.** `(auth)` (7) → `(checkout)` (24) → `_account`
(22) → `(store)` (105) → `(elpida)` verify (near-noop). Per group: migrate
call-sites (banned-* imports only ever deleted), screenshots, user sign-off,
commit.

**GROUP H — final sweep + the bag RPC fix.** Zero banned/legacy/hex refs (grep
proofs), radix dep removed, `ui/` = canonical primitives only, brand assets
re-homed, `bun run build` + `bun check` green, after-reel vs baseline,
log.md/ROADMAP updated. **Plus:** the pre-existing prod bug — `add_offer_to_bag`
RPC fails with `42702 column reference "status" is ambiguous` (seen in Vercel
runtime logs 2026-07-29). Fix in the `SECURITY DEFINER` RPC (qualify the column
reference; structured `RAISE LOG` per Principle 13), applied to eph first via
`execute_sql`, then a migration file for prod.

##### Investigation findings (2026-07-29, no fix applied)

- **Root cause (confirmed live on eph + prod):** migration
  `20260728035737_get_or_create_bag_structured_return.sql` redefined
  `get_or_create_bag` to
  `RETURNS TABLE(order_id uuid, status order_status, is_new boolean)`. The OUT
  parameter **`status` shadows the `orders.status` column** inside the
  function's queries
  (`SELECT id, status INTO v_order_id, v_order_status FROM public.orders WHERE ... status = 'bag'`
  — unqualified `status` on both sides of `=`). PL/pgSQL cannot resolve it →
  `42702` ("It could refer to either a PL/pgSQL variable or a table column").
- **Empirical proof (eph):** a minimal repro function with OUT param `status`
  doing `SELECT status INTO status FROM (SELECT 'bag' AS status) t` throws the
  identical error (function created, verified, dropped); the direct RPC call
  `get_or_create_bag` on eph reproduces the production error byte-for-byte.
- **Deployed code state:** eph + prod both run the TABLE-returning version;
  eph's `add_offer_to_bag` already uses the table-style call
  (`SELECT order_id INTO v_order_id FROM public.get_or_create_bag(...)`) — no
  secondary return-type drift. The OUT-param shadowing is the single bug. Every
  add-to-bag call (guest + auth, standard + preorder) is broken in prod.
- **Fix shape (for Group H):** in `get_or_create_bag`, table-qualify the column
  references (`orders.status`) in the three `SELECT ... INTO` queries + the two
  unique-violation fallback selects (and/or rename the OUT param), plus the
  `RAISE LOG` Principle-13 audit. Apply to eph via `execute_sql` first, verify
  the RPC green, then ship as a forward-only migration for prod.

### Group A scan results (2026-07-29)

201 non-test TSX files scanned for inline primitives, hand-rolled overlay/menu
imposters, layout violations, raw hex, skeleton imposters, glass, and legacy
tokens. 138 files carry at least one finding.

**By violation type** (hits / files):

| Violation                                  | Hits | Files | Notes                                                                                                                                                                                                        |
| ------------------------------------------ | ---- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| legacy `ink`/`surface` tokens              | 345  | 90    | bulk of the work; worst: mobile-drawer 21, footer 13, guest-account-access 13, section 12, user-entry-link 10                                                                                                |
| `w-full`                                   | 169  | 90    | mostly legit layout (grids/flex); button-specific cases fixed per-component                                                                                                                                  |
| `space-x/y-*`                              | 60   | 18    | shadcn rule: convert to `flex` + `gap-*`                                                                                                                                                                     |
| glass                                      | 57   | 20    | glass-dock/drawer/popout + 17 route files                                                                                                                                                                    |
| hand-rolled portal/dismiss/AnimatePresence | 52   | 13    | **the menu/modal imposters**: auth-portal, filter-section, glass-popout, hero-banner, mobile-drawer, sibling-picker, toaster, image-gallery, product-detail-client, dock, glass-drawer, overlay, user-anchor |
| `animate-pulse` skeleton imposters         | 50   | 15    | 11 dedicated `*-skeleton.tsx` files in (store) + loading.tsx + 3 inline — all replaced by coss `skeleton` compositions                                                                                       |
| inline motion objects                      | 22   | 13    | AGENTS.md: every Variants/Transition must come from `src/lib/motion.ts`                                                                                                                                      |
| raw hex                                    | 13   | 5     | google-icon (brand-legit), variant-selector, hero-pattern, icon.tsx, opengraph-image (OG — legit literals per DESIGN.md)                                                                                     |
| inline `<button>`                          | 8    | 6     | all inside `components/ui` imposters themselves (slider, step-indicator, theme-toggle, user-anchor) — die with their files                                                                                   |

**By area** (files with findings / total non-test TSX):

| Area                | Files   | Migration group                                              |
| ------------------- | ------- | ------------------------------------------------------------ |
| `app/(store)`       | 69/105  | G (last)                                                     |
| `app/(checkout)`    | 14/16   | G                                                            |
| `app/_account`      | 13/21   | G                                                            |
| `app/(auth)`        | 4/5     | G (first)                                                    |
| `app/(elpida)`      | 3/8     | G verify (near-noop)                                         |
| `components/ui`     | 22/27   | B + C (primitives)                                           |
| `components/admin`  | 3/4     | G (elpida verify)                                            |
| `components/orders` | 0/2     | clean already                                                |
| `emails/`           | 6 files | **out of scope** — react-email inline-style system, not coss |

**Hand-rolled overlay/menu imposters (the Group C kill list):** `auth-portal`
(dialog), `filter-section` (collapsible/disclosure), `glass-popout` (dialog),
`hero-banner` (dismiss layer), `mobile-drawer` (sheet), `sibling-picker`
(dialog/sheet), `toaster` (coss toast/sonner pattern), `image-gallery`
(dialog/lightbox), `product-detail-client` (drawer usage), account `dock`
(popover/sidebar), `glass-drawer` (sheet), `overlay` (deleted — coss overlays
own their stacking), `user-anchor` (popover+avatar+toggle).

**Domain compositions for Group D particle mapping:** auth forms (3), checkout
forms (contact/shipping/mpesa/paypal/coupon/inline-sign-in), checkout-flow
stepper, orders status-timeline, elpida orders table, account recent-orders
list-tile, pedie-promise list-tile, catalog-grid empty-state, search-bar
(input-group), condition-badge (badge variants).

### Definition of done (coss migration)

- No `banned-*` file exists; no importer references one.
- `@radix-ui/*` fully removed from `package.json`.
- Every `src/components/ui` file is a coss/Base-UI canonical primitive; brand
  assets live outside `ui/`; no file in the repo authors UI outside the ladder
  (Group A inventory all resolved).
- `grep` finds zero `ink`/`surface`/`glass`/legacy-hex references in `src/`.
- `.elpida` scope gone from `globals.css`; one unified token set carrying the
  coss radius scale + Pedie palette.
- `bun run build` + `bun check` green; after-reel reviewed against baseline;
  `add_offer_to_bag` verified fixed on eph.

---

## Full migration plan (locked 2026-07-29)

**Goal:** the branch ends with pedie fully migrated from legacy non-shadcn
components + tokens to themed shadcn Base UI (Maia style), the `.elpida` bridge
assimilated into one token set, the legacy palette deleted, and zero `banned-*`
importers remaining.

### Directives

1. **Single headless system:** `@base-ui/react` v1, via shadcn CLI templates
   (`base-maia` style). Never two headless libs.
2. **Icons:** `react-icons/tb` only — the Tabler glyph set via react-icons,
   **not** the `@tabler/icons-react` SDK, never lucide. Icons are first-class
   children with `data-icon` placement (`<TbX data-icon="inline-start" />`);
   `[&_svg]`/`[data-icon]` CSS handles sizing. No sizing classes on icons.
3. **Tokens locked:** DESIGN.md + `globals.css` are the token contract. The
   preset's reference tokens are **not** adopted — shadcn semantic names
   (`primary`/`secondary`/`muted`/`accent`/`destructive`/`border`/`ring`) are
   themed to the Pedie palette via `globals.css`.
4. **Primitives are authoritative:** route components consume primitives as the
   primitives want to be consumed (variants/props/`asChild`/`data-slot`). No
   component restyles a primitive's internals; missing capability extends the
   primitive with a new variant/prop. No inline primitives (AGENTS.md).
5. **Glass is banned:** the `glass`/`glass-search`/`glass-depth` utilities,
   `GlassDock`, `GlassDrawer`, `Overlay`, and `glass-popout` all die.
   Replacements: `Sheet` (drawers), `Dialog` (popouts), `Popover` (dock menus).
   Where translucency is genuinely wanted it is applied at the composition level
   (`bg-popover/95 backdrop-blur`), never as a reusable glass system.
6. **CTA labels:** terse imperative action words where applicable — "Save", not
   "Save to orders" (DESIGN.md).
7. **CLI:** `bunx --bun shadcn@latest`. Bootstrap preset:
   `init --preset b2C6hQsJm --template next --pointer` (`--pointer` = pointer
   cursor on interactive primitives). `components.json` `tailwind.css` points at
   `src/app/shadcn-sinkhole.css` — an **unimported** sinkhole — so generated
   theme CSS lands there and `globals.css` is never clobbered. Verify `git diff`
   on `globals.css` is empty after every CLI run.
8. **Ban-first lint-hunt tactic:** each legacy primitive is renamed
   `banned-<name>.tsx` and every call-site rewritten to the `banned-*` path
   _first_; the lit import surface then guides the hunt. A `banned-*` import is
   never added to new code — only ever deleted.
9. **Component-by-component:** one primitive at a time, fully landed (template
   swap + call-sites + tests + gate) before the next. No big-bang.
10. **Visual review loop:** Playwright screenshots (1440×900, light + dark) per
    key URL, held in `/tmp` (context only — never committed). The user
    greenlights commits from the visuals.
11. **Commits:** per phase, per `.agents/skills/commit/SKILL.md` — lowercase
    `prefix: subject`, no emojis, never `--no-verify`, grouped by domain.
12. **Non-primitive relocation:** `ui/` holds canonical primitives only.
    Brand/asset components (`logo`, `brand-logos`) move to the shared
    `(store)/_components/`.

### Imposter map (current `ui/*` → canonical target)

Replace-in-place with the CLI template (existing files verified against the real
template — "compliant" files are not assumed compliant):

| Current file      | Canonical target                                                                               | Call sites |
| ----------------- | ---------------------------------------------------------------------------------------------- | ---------- |
| `separator.tsx`   | `separator` on `@base-ui/react` — **first** (retires the last `@radix-ui/react-separator` dep) | 4          |
| `button.tsx`      | `button` (keep `buttonVariants` for link anchors)                                              | 60         |
| `badge.tsx`       | `badge` + Pedie lifecycle variants (`success`/`warning`/`info`) as cva extension               | 8          |
| `card.tsx`        | `card` full family (Header/Title/Description/Content/Footer/Action)                            | 2          |
| `input.tsx`       | `input`                                                                                        | 10         |
| `textarea.tsx`    | `textarea`                                                                                     | 1          |
| `checkbox.tsx`    | `checkbox`                                                                                     | 1          |
| `radio-group.tsx` | `radio-group`                                                                                  | 2          |
| `select.tsx`      | `select` composition (onValueChange emits `string \| null`)                                    | 3          |
| `label.tsx`       | `label`                                                                                        | 1          |
| `field.tsx`       | `field` (`data-invalid` + `aria-invalid`)                                                      | 1          |
| `input-group.tsx` | `input-group` (InputGroupInput/Textarea/Addon)                                                 | 1          |
| `alert.tsx`       | `alert` (markup-only)                                                                          | 9          |
| `table.tsx`       | `table` family                                                                                 | 2          |

Add (new canonical primitives) and what they replace:

| New primitive                     | Replaces                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| `sheet.tsx`                       | `glass-drawer.tsx` (bag-drawer, mobile-drawer) + `overlay.tsx`                         |
| `dialog.tsx`                      | `glass-popout` + modal usages                                                          |
| `popover.tsx`                     | `glass-dock` menus + `user-anchor`                                                     |
| `tabs.tsx`                        | `slider.tsx` — **misnamed, it is a tab control** (tech-essentials-tabs, auth-portal)   |
| `toggle.tsx` / `toggle-group.tsx` | `theme-toggle.tsx` + 2–7-choice option sets                                            |
| `empty.tsx`                       | `empty-state.tsx` (catalog-grid)                                                       |
| `skeleton.tsx`                    | scattered `animate-pulse` placeholders                                                 |
| `spinner.tsx`                     | button loading (Button has no `isPending`; compose Spinner + `data-icon` + `disabled`) |
| `avatar.tsx`                      | `identicon.tsx` (with `AvatarFallback`)                                                |

Delete / re-home (app compositions, not primitives):

- `card-shell.tsx` (5) → routes compose `card.tsx` directly.
- `list-tile.tsx` (2) → `card`/`item` composition.
- `step-indicator.tsx` (3) → thin domain wrapper on Badge+Separator (or a
  registry stepper if confirmed).
- `brand-logos.tsx` (6), `logo.tsx` (5) → brand-locked assets, move to
  `(store)/_components/`.
- `theme-toggle.tsx` (3) → rebuilt as a `toggle` composition.
- `user-anchor.tsx` (1) → account composition: popover + avatar + toggle.
- `overlay.tsx`, `glass-dock.tsx`, `glass-drawer.tsx` → **deleted outright**;
  Sheet/Dialog ship their own overlay and stacking.

### globals.css assimilation (bridge collapse)

- Fold the `.elpida` light/dark overrides into the `@theme` root / `.dark`
  blocks (mostly duplicated unified values; deltas: background, status fills,
  border).
- Delete legacy palette sections 1–2 (`green-base`, `ink`, `surface*`, `glass*`,
  `badge-*` ramp, `radius-3xl/4xl`; `brand-mpesa`/`brand-paypal*` survive only
  if `brand-logos` still needs them as tokens).
- Delete the three `glass` @utilities; keep `focus-ring`.
- End-state: one unified token set in `@theme` + `.dark`, no scopes, no legacy
  names. This is the visible storefront rebrand moment.

### Route migration order (after primitives land)

`(auth)` (7) → `(checkout)` (24) → `_account` (22) → `(store)` (105) →
`(elpida)` verification pass (should be near-noop).

### Metadata assets (scoped 2026-07-29)

- `src/app/icon.tsx` — uses `LogoIcon` (correct Pedie mark) but stale wrapper
  green `#10b981` → brand `#2ed13e`; fix in Phase 3 token sweep.
- `src/app/opengraph-image.tsx` — hand-rolled SVG **missing the leaf path** the
  real `LogoIcon` has, stale `#22c55e` + zinc gradient → swap to `LogoIcon`,
  brand `#2ed13e`, true-black canvas family per DESIGN.md; badge chips keep
  semantic state colors. ImageResponse inline-style constraint (no Tailwind) is
  documented as the reason these two files hold literal values — the literals
  must mirror DESIGN.md hexes, not the legacy palette.

### Definition of done (full migration)

- No `banned-*` file exists; no importer references one.
- `@radix-ui/react-separator` removed from `package.json`.
- Every `src/components/ui` file is a themed shadcn Base UI primitive; brand
  assets live outside `ui/`.
- `grep` finds zero `ink`/`surface`/`glass`/legacy-hex references in `src/`.
- `.elpida` scope gone from `globals.css`; one unified token set.
- `bun run build` + `bun check` green; after-reel reviewed against baseline.

---

## What the bootstrap landed

- `@base-ui/react@1.0.0-rc.0` (the v1 `latest` line) +
  `class-variance-authority`.
- **New primitives** in `src/components/ui/`, on standard shadcn token names
  themed to our palette:
  - `button.tsx` — `Button` + `buttonVariants`
    (default/secondary/outline/ghost/destructive/link ×
    default/xs/sm/lg/icon/icon-sm), `loading` prop, `[&_svg]` icon sizing.
  - `badge.tsx` — `Badge` + `badgeVariants` (stock variants plus
    `success`/`warning`/`info` for the order lifecycle).
  - `select.tsx` — Base UI Select composed shadcn-style:
    `Select`/`SelectTrigger`/`SelectValue`/`SelectContent`/`SelectItem`/
    `SelectLabel`/`SelectSeparator` (Portal + Positioner are bundled inside
    `SelectContent`).
- **Banned:** `button.tsx` → `banned-button.tsx`, `badge.tsx` →
  `banned-badge.tsx`, `inputs/dropdown.tsx` → `inputs/banned-dropdown.tsx`; all
  53 consumer files rewritten to the `banned-*` path. The storefront is
  behaviourally untouched — every legacy usage is simply, loudly named.
- **`/elpida` migrated to the new primitives** as the reference implementation
  (status badge, status form, list + detail links).
- Already canonical from the admin foundation, no legacy twin to ban:
  `card.tsx`, `separator.tsx`, `table.tsx`.

---

## The per-primitive recipe

Repeat this loop for each primitive, one focused commit each:

1. **Build the new primitive** in `src/components/ui/<name>.tsx` from the shadcn
   Base UI docs (`ui.shadcn.com/docs/components/base/<name>`). Standard token
   names only (`primary`, `secondary`, `muted`, `accent`, `destructive`,
   `border`, `ring`, …) — **never** the legacy `ink`/`surface` names, never raw
   hex. Compose classes through `cn`, variants through `cva`, and add
   `data-slot="<name>"`.
2. **Rename the legacy file**
   `git mv src/components/ui/<name>.tsx src/components/ui/banned-<name>.tsx`
   (inputs live under `inputs/`).
3. **Rewrite every importer** to the `banned-*` path (script it; see below), so
   the storefront keeps working untouched.
4. **Migrate the `/elpida` call-sites** to the new primitive, adapting to the
   new API (see the deltas below).
5. **Gate:** `bun types` → `bun test` → `bun run f`. Update any test asserting a
   rendered contract the primitive no longer produces.
6. **Migrate storefront call-sites opportunistically** — only files you are
   already touching for other reasons. A `banned-*` import is never added to new
   code; it is only ever deleted.

### Scripted import rewrite

```bash
node - <<'JS'
import fs from "node:fs"; import { execSync } from "node:child_process"
const NAME = "dialog"                     // <- the primitive being banned
const files = execSync(`grep -rl 'components/ui/${NAME}"' src --include=*.tsx --include=*.ts || true`)
  .toString().trim().split("\n").filter(Boolean)
for (const f of files) {
  fs.writeFileSync(f, fs.readFileSync(f, "utf8")
    .replaceAll(`/ui/${NAME}"`, `/ui/banned-${NAME}"`))
}
console.log("rewrote", files.length)
JS
grep -rn "components/ui/${NAME}\"" src | grep -v banned || echo CLEAN
```

---

## Remaining inventory

Legacy primitives still to convert, with current call-site counts. Order is
demand-driven (build when `/elpida` needs it), except the separator, which is
scheduled because it carries the last Radix dep.

| Legacy file                                                                                                                                                                     | Call sites | Base UI part        | Notes                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `separator.tsx`                                                                                                                                                                 | admin      | `Separator`         | **Scheduled** — swapping this retires `@radix-ui/react-separator` and completes single-system.                    |
| `alert.tsx`                                                                                                                                                                     | few        | (styled element)    | shadcn Alert is markup-only.                                                                                      |
| `overlay.tsx`, `glass-drawer.tsx`, `glass-dock.tsx`                                                                                                                             | storefront | `Dialog`, `Popover` | Storefront-flavoured; convert during the storefront rebrand, not before.                                          |
| `list-tile.tsx`, `card-shell.tsx`, `empty-state.tsx`, `step-indicator.tsx`, `slider.tsx`, `identicon.tsx`, `logo.tsx`, `brand-logos.tsx`, `theme-toggle.tsx`, `user-anchor.tsx` | storefront | n/a                 | App-level compositions, not headless primitives. Re-home during the rebrand; they are not part of this migration. |

**Not yet needed:** `dropdown-menu` (an action menu — build it when a
row-actions or user menu lands), `Dialog`, `Popover`, `Tooltip`, `Tabs`,
`Combobox` (the command palette). Each arrives via the recipe above.

---

## API deltas that bite

Learned during the bootstrap — expect these when swapping call sites:

- **Links are not buttons.** The legacy `Button` accepted `href` and rendered an
  anchor. The new one is a real `<button>`. For links use
  `buttonVariants({ variant, size })` as the `className` on `next/link`. Do not
  give Base UI's Button an href — it always applies `role="button"`, which
  overrides the anchor semantics.
- **Icons are children, not props.** `leadingIcon={<X/>}` → just put `<X/>`
  before the label; `[&_svg]` handles size and the flex `gap` handles spacing.
- **Loading:** `status="loading"` → `loading={true}`.
- **Select is a composition, not an `options` array.** `<Dropdown options=…>` →
  `<Select><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>…items… </SelectContent></Select>`.
- **Base UI `onValueChange` emits `string | null`** (it supports clearing). With
  react-hook-form, guard the null before calling `field.onChange`.
- **Tokens:** legacy `text-error` → `text-destructive`; `bg-surface` →
  `bg-card`/`bg-background`; `text-ink`/`text-ink-muted` →
  `text-foreground`/`text-muted-foreground`.
- **Tests** that assert rendered chrome will break: the Select trigger exposes
  an `aria-label` rather than the option text. Prefer `getByLabelText` /
  `getByRole` over text matching for controls.

---

## Conventions these primitives enforce (DESIGN.md)

- **Buttons size to their content.** Never `w-full`, never stretched to fill a
  row; alignment (start/center/end) is the parent's job.
- **Terse, imperative labels.** "Save", not "Save to orders".
- **Icons matter** — `react-icons/tb` (Tabler) only; lucide is banned. Placement
  and pairing are deliberate, not decorative.
- **No inline primitives.** A component that needs something a primitive lacks
  extends the primitive with a variant/prop; it never re-styles a raw element.

## Definition of done

- No `banned-*` file has any importer, and the files are deleted.
- `@radix-ui/react-separator` is removed from `package.json`.
- Every `src/components/ui` primitive is either a themed Base UI/shadcn
  component or an app-level composition built from them.
- `AGENTS.md` primitives rule and the `DESIGN.md` button/label/icon conventions
  are the only guidance anyone needs to add a new one.
