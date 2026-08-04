---
type: Reference
title: Chronological Operations Log
description:
  Chronological log of documentation ingestion, updates, and lint audits.
tags: [log, audit, ingestion, maintenance]
---

**TL;DR** — strictly reverse-chronological. Prepend each new
`## [YYYY-MM-DD] <kind> | <topic>` block directly below this line; never append
to the bottom. Post-task validation output (test counts, gate runs) belongs in
`.gossip/*_REPORT.md`, not here. This log records decisions and edits.

## [2026-08-04] decision | the bag caps at five and hands the rest to the PDP

Closes the last non-trivial item on PR 159.

**The bag was trying to be a PDP.** It painted one carousel item per unit with
no limit, so a twenty-unit product cost twenty pages in the narrowest surface in
the store. By the time a shopper reaches the bag they have already compared;
what the bag owes them is "you own this" and "you could also take that" — which
is also Pedie's answer to the ordinary cart's quantity stepper, since no two
units here are interchangeable.

**`get_offer_siblings` gained `p_limit` (default 5)** and now returns
`{ units, remaining, more }` instead of a bare array. It had exactly one caller,
`get_bag_siblings`, so the shape was free to change; the PDP reads
`get_pdp_data` and is untouched.

**Owned units are never cut** — the cap spends itself on the available tail, so
a group legitimately exceeds five when the shopper holds more. Hiding one would
hide money they are about to pay.

**`more` is an identity, not a URL** (`product_slug` + `sku`), because the
storefront, the Flutter app and the WhatsApp flow route differently. It points
at the first unit the cap dropped, so the destination is unseen and its CTA
reads Add. Null when nothing was dropped.

**It quotes no count.** The bag's group spans the whole product while the PDP's
stack is one exact configuration, so a number promised in the drawer is one the
destination cannot honour.

Measured on eph before writing any client code:

- 5 units, 12 remaining, pointer to an unseen sku (no bag).
- 6 owned against a cap of 5 → 6 units, 0 available, pointer. Owned intact.
- 2 owned → 2 owned + 3 available = 5, remaining 12.
- One distinct offer type throughout, and `more` never a unit already held.

**A bug the measurement caught**: the first applied version dropped
`order_item_id` from the payload entirely — I had pulled it into a column to
partition on and never merged it back. Every unit would have read as available,
offering the shopper things they already owned. Found because the verification
query counted owned and available and got zero for both.

**A second one, caught in the browser**: the pointer is a slide but not a unit,
so the indicator announced the last dot as "available unit 4 of 3".

**The two per-bag-type disclosures are now `Accordion`.** The spec's "no
accordion in the bag drawer" was read wider than the bug it described: that bug
was a disclosure per UNIT inside a fixed-height track. Measured, the drawer body
is `min-h-0 flex-1 overflow-y-auto` with the subtotal inside that scroller, so a
SECTION expanding scrolls rather than covering it. Verified in both viewports
with subtotal, deposit and checkout all visible below the open panel.

Two seeded bags remain on eph for this — a six-unit and a two-unit preorder bag
on `iphone-15-pro` — left in place as fixtures.

## [2026-08-04] fix | no configurator chip is inert, and each one quotes what it lands on

Reported on `/products/iphone-15-pro?sku=sku-qsebdaa9`. Measured before touching
anything: **all five condition chips were dead**, not some. That product has
exactly one 512GB offer, so no other grade had a 512GB counterpart and the whole
ladder was inert while looking fully alive.

**The price was a second untruth**, and the worse one. It came from the cheapest
offer of that grade anywhere in the product, ignoring the standing storage and
colour — so the SELECTED chip read `Acceptable from KES 77,599` while the unit
selected cost `KES 84,499`. A number true of the catalogue and false of the tap.

**Neither hidden nor disabled.** Hiding empty grades loses the grading ladder,
which is the store's argument, and makes chips appear and vanish as storage
changes. Disabling leaves a rung that either keeps a misleading price or says
only "no" — neither is actionable, and both are the page narrating a constraint
it worked out itself.

**The tapped axis wins; the others yield colour, then storage, then condition**
— the order a shopper asks in. A chip exists only because an offer carries that
value, so the last rung always lands and a dead end is structurally impossible.
A property test asserts that across every value from every standing
configuration.

The consequence, recorded because it is a real behaviour change: tapping a
storage this grade does not come in moves the grade. The alternative is the dead
chip being removed, and the chips visibly move so the trade is legible.

**The same bug was latent on the other two axes.** `findMatchingOffer` treated
condition and storage as hard constraints and returned undefined when their
intersection was empty; only colour yielded. Storage chips could go dead the
moment the data reached that shape.

The rule is a SHARED CONTRACT with the Flutter app and the WhatsApp flow, and is
written down as one. It stays client-side only because it needs to know which
control was tapped — a fact about a gesture, not about the goods.

`variant-selector.tsx` had no test file and was a guard-baseline entry; the pure
resolver now carries its own.

## [2026-08-04] change | reviewer findings folded in, and every disclosure is an Accordion

Closes the last review round on PR 159, leaving the bag's own n > 5 as the only
non-trivial item outstanding.

**The stack's page follows the selection when the set changes under it.**
Picking a different condition or colour chip replaces `siblings` wholesale; open
on page two, the new offer is usually index 0, so no row read as chosen while
the buy box already showed it. `pageBounds` clamped, so nothing threw — the
surface just disagreed with itself. Adjusted during render rather than in an
effect, so there is no frame showing the wrong page and no second effect to
fight the first. The test for it was vacuous on the first attempt (the
replacement set was small enough that the clamp rescued it); it now uses a set
where page two still exists, and removing the fix fails it.

**The stack's trigger is named.** Closed, its content is two entire cards, so
the control announced both card descriptions end to end — every price, badge and
battery figure — as the name of a button whose whole job is "open this".

**Both hand-rolled disclosures are now `Accordion`.** The drawer's category list
was a `Button` wearing `h-auto p-0` plus `useState` plus a framer-motion height
animation; the footer's mobile columns were a native `<details>`. Both rules
that flagged them — `no-button-as-container`, `no-native-disclosure` — are
clean.

**The footer stayed a server component.** `FooterGroup` is its own client
component, so importing `Accordion` does not drag four static link lists, the
brand plate and the payment marks across the boundary to hydrate for one
chevron. Each column keeps its own root: `<details>` let a shopper open Help and
Shop at once, and a shared root would close one to open the other.

**Verified in a browser where the data allows.** Footer: columns open
independently on mobile, all four triggers hidden on desktop where the lists are
already printed. The drawer's disclosure branch is unreachable on eph — one
category, no children — so it is pinned in `mobile-drawer.test.tsx`, which was
also a missing-test entry in the guard baseline. Baseline went 185 → 184.

Two stale paragraphs excised from the spec: the card naming "only the
DIFFERENCE" (it prints the box verbatim) and "segmented by destination" (a stack
in price order has no seams; the origin is a badge per card).

## [2026-08-04] reversal | the sibling stack navigates, it does not shop

**Supersedes the entry below in full.** That entry made sibling cards checkboxes
that toggled bag membership. Every part of that was wrong, and the root cause is
worth more than the symptom: the surface was built without checking what the
database already decides.

`get_pdp_data` emits exactly one `cta` per offer — `add_to_bag` for standard and
preorder, `external` for an affiliate with a `source_url`, `whatsapp` otherwise
— and `add-to-bag.tsx` has always rendered all four. The checkbox was a second
CTA system beside the one Postgres ships, and it knew less.

**Clicking a sibling now only focuses the PDP.** The always-visible CTA is the
add/remove. A bagged unit gets a badge, display only, and keeps its place in
price order — re-ranking per shopper would hide the cheapest below the fold.

**The near-miss worth recording.** A reviewer proposed gating the card on "can
this go in a bag". That would lock every affiliate and offsite unit, and since
the card is how an offer is reached, they could never be sold — the DB assembles
a WhatsApp link for exactly those. The correct answer was not a better filter
but no filter: the front end does not decide what is actionable.

**Dead guard removed.** `get_pdp_data` already filters
`quantity > 0 OR offer_type <> 'standard'`, so a sold-out standard offer never
reaches the PDP. The `soldOut`/`locked` branch, its badge, and its test were
guarding a state that cannot occur.

**Carousel gone, stack always.** One presentation at every count. The stack
shows a REAL offer peeking beneath the focused one — that peek is the entry
point, replacing a ghost "See all n" text button that nobody would read as an
affordance. Opening swaps the trigger for "Showing all n" so the focused price
is not printed twice on one screen.

**Pagination is evened out.** `balancedPageSizes` caps at five, then spreads:
seven reads 4 + 3, not 5 + 2, because a two-item second page reads as leftovers.
No page-size control, on purpose. Client-side slicing of a set that already
arrived whole; a round trip per page would query rows already in memory.

**`Accordion` added** from `@coss`, vendored unpatched. It also makes the
hand-rolled disclosures in `mobile-drawer` and the footer a one-pass migration —
not taken in this slice.

**`ErrorBoundary` moved to `particles`, overhauled, and pointed at the PDP.** It
existed and was used on the homepage only, which is why a throw on the PDP left
a blank `main` under a sticky bar that kept painting — the bar is a portal on
`document.body`, so it survives the tree that died. It now takes `resetKeys`
(the old one stayed broken for the session once it caught), announces itself as
an alert, names the surface in its log line, and reuses `Empty` for the
fallback.

**`revalidatePath("/", "layout")` removed from add and remove.** It purged the
cache for the whole catalogue and every PDP because one shopper bagged one unit.
Callers now `router.refresh()`, which re-renders only their own tree. Verified:
header count still updates, zero scroll movement.

**TWO CORRECTIONS TO MY OWN MEASUREMENTS**, both the same mistake — treating an
instrument artefact, or an untested hunch, as a finding.

1. I reported the revalidation as the cause of the scroll-to-top, "measured at
   773px". It was not. Playwright scrolls an off-screen element into view before
   clicking it, and the locator had matched the off-screen card CTA rather than
   the sticky one. Clicking only what is already in the viewport, the original
   code moves the page zero pixels. The change stands on cache grounds; the
   scroll claim was invented by the instrument.
2. I then built the rows as hand-rolled `role="radio"` buttons to dodge Base
   UI's hidden `<input>` at `position: fixed; top: 0`, on the theory that focus
   landing there scrolls the page. Measured: picking a card 760px down moves the
   viewport zero pixels. The rows are now `Label` + `visuallyHidden` `Radio`,
   the pattern the swatches and chips already use.

The rule both point at: click only what is already on screen, and measure the
premise before designing around it.

## [2026-08-04] superseded | sibling cards are checkboxes, and the list expands in place

**Radios became checkboxes.** A radio said "pick this instead", which is only
half of what the surface is for — a shopper who wants two units of the same
configuration should not have to open the bag between them, and a control that
silently kept only the last one lies about what they are buying.

A click now does TWO things, because they are one intent: it toggles that unit's
place in the bag, and it makes it the offer the page is about. You can only bag
what you are looking at, so focus follows the choice rather than competing with
it. Focus moves on removal too, so the page keeps describing what was just acted
on. Two states, two visual channels: FOCUSED is a ring, IN THE BAG is the
border, the tint, and an "In your bag" pill.

The earlier objection — never put a spend under every thumb position in a
scrolling row — stands, but was about an IRREVERSIBLE spend. A checkbox undoes
itself with the same tap, in the same place.

**PAGING NEVER MUTATES** is the invariant this model creates, and the one thing
that would be catastrophic to get wrong: were focus alone enough to toggle,
browsing seven units would buy seven. Swipe and step controls move focus only; a
click toggles. Tested directly, and the test also asserts focus DID move, so it
cannot pass by the control doing nothing. Verified end to end against the seeded
7-unit ladder: 5 pages → nothing bagged; click #3 → one held; click #5 → two
held at once; click #3 again → only #3 released.

**`useBagToggle` extracted.** The buy box and every card flip the same bit.
Written twice they drift — one growing a toast the other lacks, one forgetting
that REMOVAL is addressed by the order item while ADDITION is addressed by the
offer. That asymmetry is the failure the hook exists to prevent, and it has its
own test.

**Past five units the list expands IN PLACE.** The strip shows one card on
mobile and two on desktop, so seven costs six taps to cross — measured, not
estimated. "See all n" swaps the carousel for a stacked list of the same cards,
and swaps back. Never a popover or a second drawer, at any count: the hook is
not leaving the page you were reading. The earlier note that a popover "earns
its place past five" is superseded.

**Copy: "See all 7 side by side" → "See all 7".** The expanded list stacks; it
is not side by side. That was the page describing a layout it does not have, in
the one place a shopper is deciding whether the tap is worth it.

**A grid item would not shrink.** On a 390px viewport the PDP's right-hand
column sat at 1608px inside a 350px grid and every card left the page — grid
items take `min-width: auto`, and the min-content width of a horizontal scroller
is the whole row laid end to end. The `min-w-0` inside the track was necessary
and not sufficient; the chain has to be unbroken. Second instance of this trap
in one component after the `fieldset`'s `min-inline-size`, so it is now written
down. Caught by measuring the ancestor widths — the screenshot just looked like
a slightly cropped card.

**Not fixed, and not ours:** remote images 400 in the sandbox because every
hostname resolves to a private IP and Next's SSRF guard refuses. It affects the
hero gallery identically. `dangerouslyAllowLocalIP` would be a real production
regression to paper over a local condition.

**Deferred:** the bag drawer's own n>5 expansion, prioritising bagged units.

## [2026-08-03] reversal | the sibling card compares itself to nothing

**Supersedes the entry below that kept the `+KES 4,900` premium.** That entry
reasoned it was safe because it is arithmetic on the data rather than a claim
about the goods. Both halves were wrong in the same way the `adds Brick` delta
before it was wrong.

A premium against the cheapest puts a NUMBER ON THE PAIN of paying more, at the
moment the shopper needs the reason — and the reason is already on the card in
the box contents and the origin badge. And "arithmetic on the data" is the same
licence that produced the descriptions this store had just banned: the page
computing a claim nobody asked it for. Today a premium, tomorrow "best value".

`Lowest` went with it, being the identical claim from the other end. Both
absolute prices are on screen; the shopper compares. What replaced them is the
deposit, moved up beside the price so all the money is on one line, and the
origin promoted from grey text to a badge — `offer_type` rendered, not reasoned
about, the same relationship `ConditionBadge` has to `condition`.

Logged rather than edited into the older entry, which recorded what was true on
the day it was written.

## [2026-08-03] rule | the page prints data, it does not describe goods

Three corrections from one review of the PDP sibling card, all the same mistake:
the front end writing prose about things it cannot inspect.

**"Same condition, size and color" was an equivalence the page cannot check.** A
unit differing by a pre-applied screen protector is not "the same color" in any
sense that helps a shopper. Replaced with the values that actually narrowed the
set — `256GB · Blue Titanium · Acceptable`. Print the filter; do not paraphrase
it.

**"Ships once imported" cost trust rather than earning it.** It exposes an
internal process and reads as Pedie not knowing its own timeline. "Ships from
abroad" is the whole of what is true today; the WHEN belongs to a shipping
pipeline that does not exist yet, and a page implying otherwise spends trust it
will have to refund.

**"Adds Brick" was a story, not a fact.** Showing only the delta means picking a
baseline and calling the rest an addition. The card prints `includes` verbatim
now — two full lists let the shopper compare, and each shows the whole of what
they get. The `+KES 4,900` premium stays, because that is arithmetic on the data
rather than a claim about the goods.

Also: the field is `color`. Customer copy drifting to `colour` is the writer's
voice leaking past the data's, and it was mine.

And the legend read "2 to choose from", which is a shopkeeper's phrase. "2
similar offers" is the buyer's.

## [2026-08-03] fix | `sr-only` never hid a single card-shaped radio

Reported as "the colour swatches have a fill bug". It is one root cause and it
was never about fill.

`<Radio className='sr-only' />` reads like it hides the control. It does not.
`sr-only` and the primitive's own `relative size-4.5` are separate utilities of
equal specificity, so Tailwind resolves the tie by EMISSION ORDER and the
primitive wins. The control keeps `position: relative` and its 18px box, in
flow. It is invisible either way, so nothing looks broken — it just eats its
parent's layout. Measured on the swatch: an 18px radio beside the colour span
left the fill **20x35 inside a 35x35 label**, which is the pill shape in the
report. The hex was correct the whole time. After the fix the fill is 35x35 and
the radio is 1x1, absolute.

Every card-shaped radio in the app was affected — condition chips, storage
chips, colour swatches — which is also the "content alignment and radio sizes"
complaint that had gone unexplained.

`Radio` now takes `visuallyHidden`, which REPLACES the geometry instead of
layering over it, and `pedie/no-sr-only-control` rejects the losing spelling on
any self-sizing control. **Same cascade trap as the glass-island chevrons**:
when a utility and a primitive's base class touch the same property, the
primitive wins and the utility fails silently. Assume it and check.

Two more things fixed by looking rather than reasoning: `Label` sets
`align-items: center`, so a column inside it is centred — the card's price sat
169px from its own left edge until it got `items-start`. And the condition and
storage chips were a content-width `flex-wrap`, giving every chip a different
size and a ragged last row; they are an equal-column grid now.

## [2026-08-03] decision | the PDP sibling track, and what a sibling is

**Siblings are not cousins**, and the distinction is what keeps this from
duplicating the variant selector. A sibling matches on ALL THREE of condition,
storage and colour — the same acceptable 256GB Blue Titanium unit, twice, at
different prices. A cousin is the blue one when you are looking at the red, and
cousins are the variant selector's job. So the track replaced the PRICE STACK
and nothing else; condition, storage and colour chips all stay.

I had this wrong first, building a track over every offer of the product, which
would have restated the whole selector inside itself.

**The card leads with price, then names only the DIFFERENCE.** Siblings share a
configuration, so what is in the box is the answer to "why does this one cost
more". Both units of the real pair carry a Cable; one adds a Brick, and that
Brick is the entire KES 4,900 gap. Listing shared items would bury it.

**Segmented by destination**, because the other reason for a gap is that the
cheaper twin is a preorder — 4 of the 10 sibling groups in the catalogue span
offer types. Header names the current group, indicator seams at the boundary,
each card repeats it for anyone who deep-linked mid-track.

**The visible unit is the selected unit**, synced both ways on the sku. Paging
without selecting left the buy box quoting a unit the shopper had scrolled past.

**Cards select; they do not add.** One Add or Remove, in the buy box, which
already speaks per offer type.

**No new query.** `get_pdp_data` already returns every variant with every offer
across all four types, and `bagContentsStore` already carries bag membership.
The widen-and-compose plan recorded earlier is withdrawn — it would have added a
second query returning a subset of what the page already had.

## [2026-08-03] gotcha | MCP apply_migration diverges the migration ledger

Two things went wrong on the sibling migrations and only one of them is
cosmetic.

**Hand-picked timestamps.** `20260803090000` and `20260803100000` were invented,
not generated — hence suspiciously round. The fix is one command,
`date -u +%Y%m%d%H%M%S`, which is what `supabase migration new` runs. A guessed
stamp is a guess at an ordering the entire history depends on, and a round one
is the slot the next guesser picks too.

**The MCP's ledger is not the repo's ledger.** `apply_migration` stamps the
version from the server clock and the name from its own argument, so it records
neither the filename nor the file's version. Re-applying an edited file adds
another row instead of replacing one. Two files, iterated through review, left
EIGHT rows on eph:

    20260803091106 offer_siblings              20260803095732 bag_siblings_payment_due
    20260803092604 bag_siblings                20260803102340 offer_siblings_live_bag
    20260803094640 offer_siblings_logged       20260803105114 offer_siblings_document_duality
    20260803094650 bag_siblings_logged         20260803111836 offer_siblings_bag_type_scope

The SCHEMA is correct — the deployed bodies match the repo files, verified by
normalised length and by marker (`v_bag_type`, `payment_due`, `RAISE LOG`). Only
the ledger diverges, and prod applying the two real files will record two
versions eph has never heard of.

So the rule: iterating on eph through the MCP is fine, but the run is not
finished until the `supabase migration repair` list is handed over — every
MCP-recorded version marked `reverted`, the real filename versions marked
`applied`. Recorded in AGENTS.md beside the migration rules.

Also known and accepted: the Supabase preview check fails whenever migrations
were applied by MCP. Green on eph is the signal that matters; prod is fed from
the repo files on merge.

## [2026-08-03] fix | ownership is scoped to the bag TYPE, not to one arbitrary bag

`get_offer_siblings` resolved the caller's bag with `LIMIT 1` over any live
order, no `bag_type` filter and no ordering. A shopper holding a standard bag
and a preorder bag at once — the supported case, not an edge one, and the whole
reason the duality exists — got an arbitrary one. Land on the wrong bag and
every unit comes back unannotated, which the drawer reads as "available" and
offers the shopper units they already hold.

This is the third time the same shape has bitten in this branch: **the lookup
that decides `order_item_id` must be scoped by every dimension the caller is
scoped by.** Status was the first (`payment_due` admitted upstream, missed
here). Bag type was this one. Both produced the identical symptom — a null
annotation read as availability — from a different missing predicate.

So the fix is not another predicate on a single resolved id. `v_order_id` is
gone; the annotation now looks for the caller's line across their live bags OF
THE MATCHING TYPE, derived from the anchor's offer type (`standard` → standard
bag, `preorder` → preorder bag, the two non-bagable types → NULL, which
correctly annotates nothing). There is no single bag to pick wrongly.

Verified on eph with a shopper holding both bags: the standard anchor annotates
1 of 9, the preorder anchor 1 of 17, and `get_bag_siblings` serving either bag
reports its own unit as owned.

## [2026-08-03] context | Pedie resells; that is why offers have types

Recorded because it explains a schema decision the code depends on and had been
carried without being written down. **Pedie is a reseller, not a refurbisher.**
It sells new, refurbished and for-parts electronics sourced from its own stock,
local deals, imports and affiliates, and `offer_type` is that sourcing:

- `standard` — held in stock, in-stock bag.
- `preorder` — an import candidate. It exists and is listed, Pedie just does not
  hold it yet; priced with a deposit and shipped on arrival. Preorder bag.
- `affiliate` / `offsite` — sold elsewhere, **not bagable**, NULL `cta`.

The two bags check out independently, which is what justifies the duality and
what `get_offer_siblings`'s same-offer-type filter enforces.

**Siblings and cousins.** The group spans the PRODUCT, so it holds siblings —
other units of the same variant — and cousins, units of another variant of the
same product. Both are addable when the offer type matches; the ranking puts
same-variant first, then nearest condition, then cheapest.

**Checkout belongs to the bag.** The path is open bag → bag → checkout, from
every surface including the PDP sibling popover and its mobile drawer, neither
of which carried a checkout control. Checkout needs the whole bag; a product
page knows one product, so a checkout control there either misstates what is
being paid for or silently sweeps in forgotten items at the worst moment.

## [2026-08-03] fix | two review findings on the sibling groups

**The mechanism in the `acceptsAdditions` comment was wrong**, and the wrong
version had been repeated in three files and this log. `get_or_create_bag`
returns the caller's `payment_due` order of that bag type ahead of any other
(PRIORITY 1), so an Add against a frozen bag resolves to the frozen bag itself
and `add_to_bag` raises `Order is not a bag`. Nothing is routed to a second bag.
The gate is still right — a control that can only fail should not be offered —
but the stated reason was invented rather than checked. Corrected everywhere,
against the deployed function definition.

**Isolating the siblings RPC was only half of never-fatal.** The parse ran in
the `Effect.try` shared with the order, items and totals, so an RPC that
succeeded with a payload the schema rejects — the RPC changed, the Zod schema
was not regenerated — threw there, failed the whole load, and dropped the bag:
the exact outcome the fallback exists to prevent, reached by the other route.
The call and its parse now BOTH live in the siblings channel: a schema mismatch
becomes a `ValidationError` on the same error path the RPC raise takes, so both
get the same structured warn and the same `{}` fallback. Keeping the parse in
the shared try — even as a silent `safeParse` — would have degraded without a
trace, and the drift it guards (RPC changed, schema not regenerated) is exactly
the case that has to be audible in server logs. The shared try no longer touches
siblings at all, which is what makes it structurally unable to fail on their
account.

Worth generalising: an enhancement made non-fatal at ONE failure point is not
non-fatal. Every step between the call and the value has to be counted — and
every fallback needs a log, or the next person debugs a missing feature with
nothing to read.

## [2026-08-03] fix | a live bag is two statuses, and both queries must agree

**`payment_due` is a live bag.** Admitting it to `get_bag_siblings`'s gate while
leaving `get_offer_siblings`'s active-bag lookup on `status = 'bag'` was worse
than not admitting it at all: `v_order_id` came back NULL, so every unit was
annotated `order_item_id: null`, and the drawer partitions on exactly that. The
shopper's own pending-payment units rendered as "Available to add" — the same
unit shown twice, once as theirs and once for sale. Before the widening that bag
raised and degraded to no groups: wrong, but safe. **A half-widening turned a
visible failure into silent wrong data**, which is the worse of the two.

The lookup that decides `order_item_id` must accept whatever set a caller gates
on. Both now read `IN ('bag','payment_due')` and each carries a comment saying
they move together.

**Separately, a frozen bag should never have offered additions.**
`get_or_create_bag` returns the caller's `payment_due` order of that bag type
ahead of any other (PRIORITY 1), so an Add against a frozen bag resolves to the
frozen bag itself and `add_to_bag` raises `Order is not a bag`. Nothing is
routed elsewhere — the control simply cannot succeed. The available segment is
gated on `acceptsAdditions`, derived from the order status, because offering a
control that can only fail is its own defect.

Correct annotation and withholding the action are SEPARATE guarantees. Either
alone still leaves a way to show a shopper their own unit for sale, so this
needed both.

**And the structural lesson from the same review round:** the sibling groups had
been made a hard dependency of the bag load, sharing `Effect.all` with the lines
and totals, so any failure failed the whole load and `orElseSucceed(null)`
turned that into a silent `redirect('/')`. Guests mid-checkout were bounced home
because `checkout/page.tsx` called `getActiveOrder` without the session it
already had in scope. An enhancement must never be able to take its host down:
that channel now logs at warn and degrades to no groups.

**Note for anyone seeding eph:** deleting `order_items` rows directly leaks
stock — the reservation is released by a trigger the delete bypasses. An offer
was left at quantity 0 this way and restored by hand.

## [2026-08-03] perf | sibling groups resolve with the bag, in one query

**`get_bag_siblings(p_order_id, p_session_id)`.** A drawer holding N distinct
products made N `getOfferSiblings` calls on open, one per stack, each a client
round trip after first paint. The set of groups a bag needs is a property of the
BAG, so the bag is what to ask. Keyed by the same `product_id` the drawer
already groups its lines by, so the caller indexes straight in. It composes the
per-offer function in SQL rather than duplicating the ranking.

Resolved inside `getActiveOrder`'s existing `Effect.all`, beside the items and
totals it belongs with. Measured in a browser: opening a two-product bag issues
**zero** server-action POSTs where it previously issued one per stack, and the
stacks render complete on first paint instead of growing a moment later.

`ProductStack` now takes the group as a prop — no fetch, no effect, no loading
state, and its tests lost their module mock along with the read. Ownership is
enforced once, on the bag; the per-offer function still annotates each unit with
the caller's own `order_item_id`, so the drawer keeps taking only unclaimed rows
as available.

**`getOfferSiblings` the action was deleted.** With the bag served this way it
had no caller, and keeping one for a surface that does not exist yet is what
AGENTS.md forbids. The RPC survives because `get_bag_siblings` composes it, so
the PDP has the query waiting without anyone holding dead TypeScript for it.

One measurement worth keeping: a first attempt to verify this seeded a preorder
offer into a standard bag, which the real add flow never does — `addOrderItem`
routes by offer type — and the drawer correctly refused to render it. The seed
was wrong, not the code.

## [2026-08-03] decision | siblings anchor on an offer; the bag stays one bag

**`get_bag_item_siblings` became
`get_offer_siblings(p_offer_id, p_session_id)`.** Every input the ranking uses —
product, variant, condition, offer_type — lives on the OFFER, so anchoring on a
bag line made a catalogue question answerable only from inside a bag. The PDP
has no bag line to anchor on, and it is asking the same question of the same
catalogue.

**Bag membership is returned, not filtered.** Each unit now carries the caller's
own `order_item_id`, or null. This is the part that keeps the PDP from becoming
a second cart: hiding owned units would force any surface wanting to say "2 of
these are yours" to reconstruct bag state from somewhere else, and a second
reconstruction IS a second bag. Two bags that disagree is the worst failure this
store can have. One answer covers what is on offer and what is mine.

An offer is public catalogue data, so the ownership exception is gone — a
visitor with no bag gets the whole group with every `order_item_id` null, which
is the PDP's case exactly. The only caller-scoped part is that lookup, bound to
their own active bag by user_id or session. A unit already in the caller's bag
also survives the quantity filter, because they are holding it.

**No new bag API was needed, and adding one would have been the mistake.** The
single mutation path already exists as `addOrderItem`/`removeOrderItem`, which
resolve ownership server-side from cookie or auth and never trust a
client-supplied identity. The single client projection already exists as
`bagContentsStore` (offer_id → order_item_id), seeded by `BagContentsSync` and
refreshed by revalidation — and the PDP's `add-to-bag.tsx` already reads it to
flip its CTA to Remove. A "bag API" layer on top would be a second place bag
state gets shaped, which is the thing to avoid. What was missing was only the
READ, and that is what this migration fixes.

The drawer keeps owned cards from the bag view, because that view carries the
price the shopper is actually being charged; it renders only the null-annotated
rows as available. Verified on eph: 9 units, 2 annotated, ranking intact, and
no-bag returns 9 with none owned.

## [2026-08-03] fix | the carousel indicator stuttered on every step

One press of next moved the dash **0 → 1 → 0 → 1**, measured in a browser on the
hero and reproducible on every carousel. Two writers: `goTo` publishes the
destination, and the scroll reader publishes whatever is nearest. Under
`scroll-smooth` the track has not moved when `goTo` returns, so the reader's
next frame still finds the previous slide and writes it back. A distant dot
click did the same, 1 → 2 → 1 → 2.

A `pendingIndex` ref records where a programmatic scroll is heading and the
reader declines to publish while one is in flight, clearing on arrival. `goTo`
owns deliberate moves, the reader owns swipes — the only division of the two
writers where they cannot contradict each other. The gate also lifts on
`pointerdown`/`wheel`, because a visitor who grabs the track has overridden the
destination and the animation may never reach it; left shut, every later swipe
would strand the indicator.

The doc claimed "the index is READ from scroll position rather than being the
source of truth". That was aspirational while `goTo` also wrote it. It is now
true per gesture kind.

## [2026-08-03] decision | the bag picker is one segmented track

**Owned and available units now share a single scroll-snap track**, and
`sibling-picker.tsx` is deleted. Two carousels that looked alike, behaved alike
and sat one tap apart were one feature with a mode switch bolted on, and "add a
similar unit" was the bolt — a seam made of chrome. The shopper now swipes from
what they have into what they could have without crossing an interaction
boundary.

**The safety argument is that the segments do not look alike, and it is the
reason a flipped trash-to-plus icon was not the answer.** Owned units are filled
rows with a line total and a bare ghost trash; available units are
dashed-outlined, carry a tinted asking price, and offer a labelled outlined
`Add`. Identical controls one swipe apart, differing only by glyph, put an
irreversible spend within reach of muscle memory. Remove is recoverable; add
costs money; adjacent controls must not carry asymmetric consequences. The bag
is the last surface where a shopper should be able to spend by reflex.

Both cards keep the same rhythm — image, details, price-and-action — so the
track has ONE height and nothing below moves at the seam. Measured at drawer
width: track 110px, subtotal at the same offset on both sides. An earlier layout
stacked the Add button under the details and made the available card 46px
taller, which the measurement caught and the screenshots did not.

**The count badge is deleted rather than relocated.** The dot indicator already
reports how many and which, so a badge repeating the number was duplicate
information — and it squatted in the left edge of the control row, which is what
made prev/next collide. The header says what a bare number cannot ("2 in your
bag · 3 more available") and does it BEFORE the shopper reaches the seam, which
is the only placement where the information prevents a mistake rather than
explaining one. With the badge gone, prev and next take the row's edges with the
indicator centred.

`CarouselIndicator` gained `seamAt` and `dotLabel`. Dots past the seam render
outlined to match the cards they point at, with a wider gap at the boundary, and
every dot says which side it leads to — the distinction has to reach someone who
cannot see the card shapes.

**Deferred:** available units come from one `getBagItemSiblings` call per stack,
so a bag with N distinct products makes N round-trips on open. The fat-DB answer
is for the bag view to carry them, which also leaves `ProductStack` with no
fetch at all.

## [2026-08-03] fix | the lint gate now covers the repo

`bun lint` ran `oxlint src scripts types`, so root config files and the whole
`tests/` directory were never checked — by the gate, or by the verification that
claimed the archaeology sweep was complete. It is now `oxlint .`, with
`ignorePatterns` in `.oxlintrc.jsonc` as the single place that decides what is
out of scope. Memory was the argument for narrowing, and it argues for scoping
the ARGUMENTS — which lint-staged already does by passing staged paths — not for
exempting directories from ever being checked. Newly reachable and fixed:
`.lintstagedrc.mjs`, whose docstring was archaeology AND described `isIgnored()`
as removed while the file defines it; and an unexplained suppression in
`tests/setup.ts`, where declaration merging into `bun:test`'s `Matchers`
genuinely requires an `interface`.

## [2026-08-02] rule | comments state what the code does today

**`pedie/no-archaeology` added at error.** A comment describing code that is not
in the tree cannot be checked against anything, so it rots silently and outlives
every reader who could correct it. The sharper cost is that naming a discarded
approach _plants_ it: the next person to open the file carries two designs
instead of one, and an agent reading the file treats the rejected one as live
context. This log is the audit trail for a change; the comment's job is the
behaviour in front of you. Same reason we take no backward compat, no aliases,
no shims.

The rule is comment-prose matching, so the disambiguation is the whole design
and is recorded here because it is the part that will be re-litigated. `used to`
carries two senses: the past-habitual one always names a subject in front of it,
so a lookbehind requires a word, backtick or quote immediately before, while the
purpose sense either follows a copula ("is used to validate") or elides its
subject at the head of a sentence or parenthetical ("Used to validate...",
"(used to remove it)") — both excluded. `the old` and `the former` mark
something superseded whatever follows them; `the previous` and `the original` do
not, because a previous render and an original import are ordinary runtime
nouns, so those two only fire on a NAMED thing (quoted, backticked or
capitalised). Suppression directives are machine syntax and are skipped
entirely. Five behavioural tests pin these boundaries against the real oxlint.

**Cleared every site the rule found**, 30 across 22 files, including six in
`globals.css`, three in `search-bar.tsx`, and four in the plugin's own
documentation. `drawer-shell.tsx` additionally named a particle that does not
exist. Lint error profile after the sweep is byte-identical to main.

**`updateDraftContact` now parses with `contactSchema`.** It had declared its
own email regex and its own Kenyan MSISDN regex, duplicating the schema the
checkout form validates against — and the two disagreed, because the form runs
the phone through `normalizeKenyanPhone` first, so `0712345678` and
`+254712345678` passed there and were rejected by the action. One definition now
serves both, and the normalized value is what reaches the column. The three
order-id checks derive from `publicOrdersRowSchema.shape.id`, matching
`@schemas/payment`; format is an early reject, not the security boundary, which
stays with RLS and the SECURITY DEFINER RPCs.

## [2026-08-01] ingest | database CLI designed; suppressions must name their error

**`openwiki/operations/database-cli.md` added.** Designs the replacement for
`scripts/supabase.sh` and records two facts verified against the installed CLI
rather than assumed. First, `migration squash`, `db dump` and `migration repair`
all accept `--db-url`, so milestone consolidation needs no Docker stack and no
link-and-unlink dance between eph and prod; context becomes per-invocation.
Second, what squash actually drops is **top-level DML**, measured at exactly 2
statements across the current 16 migrations, both in `admin_rbac`, being the
`role_permissions` matrix and the `role_landing` map. Losing them yields a
database where every staff permission check returns false. The 23 other DML
statements sit inside `CREATE FUNCTION` bodies and survive, because they are
part of the definition. Regex idempotency injection, the earlier proposal, was
solving a different problem.

**Suppressions now name what they suppress**
(`pedie/require-scoped-suppression`, AGENTS.md §Strict Anti-Patterns). AGENTS.md
banned `@ts-expect-error` outright while `.oxlintrc.jsonc` set `ban-ts-comment`
to `allow-with-description`; a rule nobody enforces is a rule that gets routed
around. The gap let a load-bearing directive be deleted as unused once its
reported code drifted from `TS2445` to `TS2379`, taking the build red. Three
requirements now: the exact error code or rule name, one line of scope rather
than a whole file, and an adjacent `INTENTIONAL:` explainer.

**Generated files are linted and typechecked.** `types/supabase.ts` and
`src/schemas/supazod.ts` opened with a blanket `eslint-disable` plus
`@ts-nocheck`, which also switched off the rule that reports suppressions, so
the files most likely to hide a violation were the ones nothing could report on.
They were hiding almost nothing: 119 of 120 findings shared one root cause, the
recursive `jsonSchema` being uninferable (`TS7022`), whose `any` cascaded
through every schema embedding it. One annotation cleared them, using the
structural `Json` from `types/supabase.ts`, since supazod's own
`Json = z.infer<typeof jsonSchema>` is circular by construction. Both generators
reproduce this now, and `lint-staged` no longer skips `src/components`.

**Order totals resolve in the view.** `vw_bag_totals` gained `total`. Checkout
rendered `gateway_amount`, a USD gateway payload, through a formatter that
prefixes KES, showing roughly 1/130th of the real figure; the bag drawer
separately showed pre-discount `subtotal`. Three surfaces, three notions of a
total, and the UI may not compute prices.

## [2026-07-31] ingest | ui migration reverted and restarted; imposters banned

**The first coss attempt was reverted (`f4aa202`).** It landed the primitives
but not the compositions. One failure mode, repeated: a primitive used as
something it is not, then fought with `className`. `Radio` used as a card
rendered a fixed dot and its own `Indicator`, discarding every caller child, so
the PDP lost its condition labels, its per-condition prices and its colour
swatches. `Button` used as a card container in `product-stack` kept the base's
`whitespace-nowrap`, so the grouped bag row could not wrap, overflowed the
drawer and painted over the subtotal. `Button` used as a brand button in
`paypal-payment` carried fourteen utility classes beside a hand-rolled banner
duplicating the feedback its own `loading` prop already provides.

Reverting recovered craft rather than losing it: `a5273a4`'s `RadioGroupItem`
had **branched on `children`**, rendering rich children as a card and bare as a
dot. The replacement was strictly less capable.

Kept, because none of it is UI: the `get_or_create_bag` ambiguity migration that
unbroke every add-to-bag in production, `bun.lock`, `components.json` (the
`@coss` registry wiring, verified correct), and the particle research.
`package.json` needed no change — `@base-ui/react`, `cva`, `motion` and `shadcn`
all predate `a5273a4`.

**A second problem was being mistaken for migration damage.** `globals.css` is
untouched by all 28 reverted commits, yet it holds three coexisting palettes,
four competing definitions of `--color-border`, a 100%-emerald `--ring` read by
22 primitives, and a dark `--popover` sitting ~5% off a pure-black canvas. That
is why outlines shouted, toasts looked transparent and the glass dock read as a
grey slab. Reverting alone would have fixed none of it, which is why **tokens go
first** in the restart.

**Six token decisions locked** (recorded in `DESIGN.md`): focus ring at ~50%
alpha; an explicit dark elevation ramp (`#000`, `#0d0f0e`, `#16181a`,
`#1e2022`); Pedie's premium radii retained over coss's tighter scale; glass kept
but promoted from a utility soup to a `PillDock` **particle** (its two consumers
being the hero carousel controls and the account tabs dock); motion split so CSS
transitions own primitive `data-state` and `motion.ts` owns content
choreography; icons moving to `@tabler/icons-react`.

On icons the stated premise was inverted and worth recording:
`@tabler/icons-react` has **no** global provider (`tabler/tabler-icons#1501` is
open), while `react-icons` does ship one. We migrate anyway — the coss CLI emits
tabler natively, `stroke` is a real prop where react-icons bakes `strokeWidth`
in, and `.tabler-icon` makes one CSS rule sufficient.

**Imposter rules shipped.** `src/components/ui/` is now formally **reserved for
primitives** — the one place allowed to build chrome from scratch — and five new
rules in `scripts/oxlint-plugin-pedie.ts` stop the rot returning quietly:
`no-inline-alert`, `no-inline-badge`, `no-inline-skeleton`,
`no-stretched-button`, `no-button-as-container`. `react/forbid-elements` also
bans native `details`, `summary` and `dialog`. `src/emails/**` is exempt
throughout: mail clients support neither our primitives nor CSS custom
properties, so its literal styling is correct rather than an imposter. Twelve
colocated tests cover the new rules, each asserting both the violation and the
compliant form that must stay silent.

Also exempted `types/banned/**` from `no-ad-hoc-zod` — documented spec stubs,
already unreachable through the `banned-*` import ban, were generating 83
phantom findings that drowned the real worklist. Lint went 242 to 159, and the
top of that list is now the migration worklist itself: 110 inline imposters.

**Restart is scoped into groups A-H** in
`openwiki/architecture/shadcn-migration.md` §Corrected plan, which supersedes
every earlier plan on that page and now also carries the particle-to-surface map
and the deferred first-party particles (`PillDock`, `Stepper`, `Gallery`,
`ProductCard`, `BagLineItem`, `FilterSidebar`, `PriceDisplay`, `BrandMark` — all
confirmed absent from the registry). Group C's per-primitive rule is the gate
the first attempt lacked: a colocated test proving caller children survive.

## [2026-07-29] ingest | coss ui pivot for the storefront migration

- **Decision:** the component source of truth for the full UI migration is now
  **coss ui** (official Cal.com design system on `@base-ui/react`), replacing
  the raw-shadcn-template plan. Resolution ladder: coss particle → coss
  primitive → Base UI styled-to-match → custom (last resort). coss theme CSS to
  the sinkhole only; structure/radii adopted, Pedie tokens kept. Primitives are
  final (no inline caller modification). Particles adopted wholesale.
- **Docs updated:** `openwiki/architecture/shadcn-migration.md` (§coss migration
  plan, groups A–H, includes the `add_offer_to_bag` 42702 RPC fix in Group H)
  and `DESIGN.md` (coss layer, adopted radius scale, sheet inset treatment).
- **Infra landed same day:** Vercel build fixed to run under real Node + webpack
  (bun shim bypass), functions on Node via `engines.node`; bun.lock retained for
  install parity.

## [2026-07-28] fix | notification_log_outbox idempotency

- **Root cause:** `ALTER TABLE ADD CONSTRAINT` inside
  `DO $$ ... EXCEPTION WHEN duplicate_object` blocks does not catch constraint
  duplicates on Postgres 17 — the exception never fires for constraint existence
  errors.
- **Fix applied:** Replaced the 3 offending blocks in
  `supabase/migrations/20260724170000_notification_log_outbox.sql` with
  `pg_constraint` existence checks (matching the pattern already used in
  `idempotent_schema_snapshot.sql`).
- **Verification:** `bunx supabase db push` applied all 12 pending migrations
  cleanly; second run reports `Remote database is up to date` — idempotency
  confirmed.

## [2026-07-28] ingest | idempotent_migrations_plan

Created `.gossip/idempotent_migrations_PLAN.md` investigating migration
idempotency for remote Supabase project apply issues. Analyzed existing
patterns, identified gaps (column additions without checks, constraint/index
guards, grant handling), provided checklist for new migrations, and outlined
immediate actions to fix remote apply failures.

## [2026-07-28] lint | storefront oxlint audit and remediation plan

- **Storefront Oxlint Audit**: Audited `src/app/(store)` domain against Pedie
  AGENTS.md invariants, identifying 26 violations across 17 files.
- **Gossip Blueprinting**: Created
  [.gossip/STORE_LINT_AUDIT_AND_PLAN.md](file:///workspaces/pedie/.gossip/STORE_LINT_AUDIT_AND_PLAN.md)
  breaking down findings into 4 actionable remediation packages (`zod` import
  map, forbidden inline elements, react performance memoization, legacy token
  purging).

## [2026-07-27] update | shadcn migration inventory

- **Migration Inventory Updated**: Cleaned up the `Remaining inventory` table in
  `openwiki/architecture/shadcn-migration.md` after recent input primitive
  deletions and replacements.

## [2026-07-27] lint | storefront migration to base ui and maia tokens

- **Base UI Primitives Migration**: Replaced Radix UI (`separator`, `slider`)
  and imposter components (`radio`, `search-field`) with canonical Base UI
  `@base-ui/react` primitives (`separator.tsx`, `field.tsx`, `select.tsx`,
  `slider.tsx`, `radio-group.tsx`).
- **Legacy Tokens Purged**: Replaced `text-ink`, `text-ink-muted`, `bg-surface`,
  `bg-surface-variant`, `bg-error-bg`, `bg-success-bg`, `bg-info-bg`,
  `bg-warning-bg` with Maia contract tokens across `src/app/(store)`,
  `src/app/_account`, and `src/components`.
- **Banned Files Deleted**: Deleted `banned-button.tsx` and `banned-badge.tsx`.
  100% of storefront and account routes now consume canonical `Button`, `Badge`,
  and `buttonVariants` primitives.
- **Verification**: Passed `bun test` (**273 pass, 0 fail**) and `bun run f`
  (`oxfmt` clean).

## [2026-07-27] update | quickstart backlog cleanup

- **Backlog refinement**: Promoted Admin Console Documentation to complete and
  updated UI Transition Gate reference to link to the corresponding architecture
  pages in `openwiki/quickstart.md`.

- **`ROADMAP.md` updated inline** with enforcement items.
- **`openwiki/quickstart.md` backlog promoted/updated**: Admin docs in progress,
  new UI Transition Gate documentation added, strict logic guard documentation
  added via quickstart.
- **`openwiki/index.md` frontmatter/schema migration** to comply with standard
  OKF.

## [2026-07-26] ingest | conventions codified into oxlint, guards and CI

**AGENTS.md is now machine-checked.** What was review-only is enforced:

- **Native oxlint** — three-layer import map (direct
  `zod`/`effect`/`@supabase/*` blocked, wrappers exempt), lucide ban, `banned-*`
  flagging, inline primitives via `react/forbid-elements`, type escapes via
  `ban-ts-comment` and `no-abusive-eslint-disable`, `no-console`, `no-alert`,
  filename casing.
- **Local plugin** (`scripts/oxlint-plugin-pedie.ts`, no new dependency) for the
  seven AST-shaped laws oxlint cannot express — it does **not** implement
  `eslint/no-restricted-syntax` (oxc#7342, closed `not_planned`): supazod
  re-coercion, inline motion, raw hex and legacy `ink`/`surface` tokens, emoji,
  silent catches, DB-shaped UI enums, client-side money math. Written in
  TypeScript, which oxlint loads directly; as plain JS the file tripped 72
  type-aware violations of its own rules.
- **`scripts/guards.ts`** for the three laws needing more than one file at a
  time: colocated tests, `.rpc()` outside an Effect wrapper, and `RAISE LOG`
  before `RAISE EXCEPTION` in `SECURITY DEFINER` bodies.

**Effect was the real gap.** The earlier work enforced only the `effect` import
path, which misses the symptom entirely; the guard found 7 genuinely unwrapped
`.rpc()` fetchers (`data/offers` x3, `data/orders`, `data/search`,
`email/payment-confirmation`, `order-claim`).

**Baseline, not bankruptcy.** 192 pre-existing violations frozen in
`scripts/guards.baseline.json` (155 missing tests, 7 Effect, 30 SQL). Known
findings report as known; anything new fails. The colocated-test set was
narrowed from a raw 243 to 155 by exempting what a unit test cannot meaningfully
assert: Next.js framework shells, `.d.ts`, the dead `_account` tombstone,
generated supazod, and modules with no callable at all.

**CI reports, it does not block.** The Code Health workflow runs lint, types,
guards, tests and build; findings become annotations on the offending line and
one self-updating PR comment with a per-rule table. Off a PR it applies the safe
autofixes and opens a PR carrying them. `release.yml` now calls it, so a release
runs the same gates a PR does from one definition. Bought rather than built:
`marocchino/sticky-pull-request-comment`, `peter-evans/create-pull-request`, and
oxlint's own `--format=github` (SARIF upload needs paid Code Security on a
private repo).

**Two silently-dead config bugs fixed.** oxlint matches `overrides` globs
against **absolute** paths, so every repo-relative glob needs a leading `**/`;
and `(`/`)` are glob metacharacters, so `src/app/(elpida)/**` matched nothing.
Every scope exemption in `.oxlintrc.jsonc` had been inert, which is why the
admin route group was still subject to the storefront-only import boundary.

**Doc conventions applied** (this entry included): `openwiki/*` is hand-editable
by agents, and `ROADMAP.md` was updated **inline** — the enforcement item is
ticked in place under the alpha.3 remaining list, with the surfaced debt added
as its own item rather than appended as a new milestone block.

**Surfaced debt, all pre-existing:** 657 lint findings — 523 legacy
`ink`/`surface` classes (mechanical find-and-replace), 136 hand-written zod
primitives, 52 `banned-*`/direct-`zod` imports, 22 raw `<button>`s, 6 PascalCase
email templates. `components/admin`, `(elpida)`, `lib/admin` and `scripts/` are
clean; admin violations found during the work were fixed rather than exempted.

## [2026-07-26] ingest | doc conventions opened up; oxlint SIGABRT root-caused

**Doc conventions (owner directive, resolves two dangling questions).**
`openwiki/*` is no longer agent-read-only: agents may hand-edit it and are
**encouraged to fix drift on contact**, after reading `openwiki/INSTRUCTIONS.md`
and preserving each page's YAML frontmatter. Pipeline-generated pages
(`tree.md`, survey pages) stay generated — fire `openwiki code --update --print`
for those. `ROADMAP.md` is edited **inline as we ship** (tick boxes, rewrite the
affected section) rather than append-only, on the condition that a supporting
`openwiki/*` page carries the detail. Both rules are now written into
`AGENTS.md` -> Wiki & Rules Architecture.

The two decisions that prompted the question were already recorded: the shadcn
Base UI lock and the demotion of the legacy-primitive ban to Priority 1 are in
`openwiki/architecture/admin.md` §Amendments (2026-07-26) and
`openwiki/architecture/shadcn-migration.md`. No re-litigation needed.

**oxlint exit-134 root-caused — prior guidance was a misdiagnosis.** The
standing note ("oxlint SIGABRTs on any js/ts parse; oxc's mmap is
seccomp-blocked") is wrong. Plain `oxlint` runs fine in the sandbox and lints
the whole repo. The panic at `crates/oxc_allocator/src/pool/fixed_size.rs` fires
**only when `jsPlugins` is configured**, because JS plugins use oxc's
raw-transfer arena, which needs a 2 GiB block aligned to 4 GiB. That alignment
routes to glibc `aligned_alloc`/`posix_memalign`, which require committed memory
and return `ENOMEM`; the same geometry via `mmap(MAP_NORESERVE)` succeeds. It is
commit accounting, not a blocked syscall. Fix is an `LD_PRELOAD` shim
(`.agents/skills/pedie/shimalloc.c`) that routes huge-alignment allocations to
`mmap` and tracks them so `free`/`realloc` `munmap` instead of aborting. Custom
oxlint rules are now verifiable locally, with real `file:line:col` output and
honest exit codes. `AGENTS.md` and `.agents/skills/pedie/SKILL.md` updated; the
old "absorb the panic" wrapper is retired.

**Baseline captured on `feat/elpida-shadcn`:** tsc 0 errors, oxfmt clean,
`bun test` 227 pass / 2 pre-existing storefront failures, oxlint 3 errors — two
of which are a real config bug (below).

**Config bug found:** `(` and `)` are glob metacharacters, so every
`.oxlintrc.jsonc` override glob naming a Next.js route group
(`src/app/(elpida)/**`) silently never matches. The admin route group is
therefore still subject to the storefront-only import boundary. Escaped parens
match correctly; fix lands with the linter work.

## [2026-07-26] ingest | shadcn Base UI bootstrap + legacy primitive ban

Merged #137, branched `feat/elpida-shadcn`. Installed
`@base-ui-components/react@1.0.0-rc.0` (v1 `latest`) + `cva` and built themed
`button` (+ `buttonVariants`), `badge`, and a Base UI `select` on standard
shadcn tokens. Renamed `button`/`badge`/`inputs/dropdown` to `banned-*.tsx` and
rewrote all 53 consumer files, so the storefront is behaviourally untouched
while every legacy usage is loudly named. Migrated `/elpida` to the new
primitives as the exemplar (status badge, status form Dropdown -> Select with a
terse "Save", list + detail links via `buttonVariants` on `next/link`). Plan for
the rest: `openwiki/architecture/shadcn-migration.md` (per-primitive recipe,
remaining inventory with call-site counts, API deltas, definition of done).

## [2026-07-26] fix | set_order_status validates source state (fat-DB, red-level)

greptile flagged that `set_order_status` validated only the target status, so a
caller holding `orders.write` could call the RPC directly and mark an unpaid
`bag`/`payment_due` order `fulfilled` — the `/elpida` UI hid those source
states, but the RPC is the write boundary, so the rule belonged in the DB
(front-end-only guarding is a fat-DB violation and a security gap). Migration
`20260726050000` reads the current status under definer rights with `FOR UPDATE`
and permits only `processing → fulfilled|cancelled`, `fulfilled → cancelled`,
`cancelled → processing`, plus same-status no-ops;
`bag`/`abandoned`/`payment_due` are system/gateway-owned (payment attaching
flips `payment_due → processing` via `handle_order_payment_state_transition`)
and `refunded` stays with `orders.refund`. Verified on eph as a staff caller:
`payment_due → fulfilled` and `bag → fulfilled` rejected (42501),
`fulfilled → processing` rejected (22023), while `processing → fulfilled` and
`cancelled → processing` succeed. Codified the general rule in `admin.md`
§Amendments (every staff-write RPC validates source + target + permission) and
narrowed the state-machine deferment to side-effects only. `set_order_status` is
still the only staff-write RPC (audited).

## [2026-07-26] update | PR #137 review fixes + Base UI lock + primitive-ban demotion

Opened PR #137 (orders module + RLS hardening + docs) and folded the review
findings. Fixed: greptile P1 stale status control (RHF `values` re-sync); qodo +
pullfrog Principle-13 logging (`RAISE LOG` before each raise in
`set_order_status`); qodo action-required — **deleted** the intermediate
`20260726030000_orders_staff_write.sql` (its blanket UPDATE policy left an
unsafe window; `set_order_status` is the sole staff write path); qodo
invalid-status submit (status control is read-only for system-managed states,
offers only writable targets, typed `WritableStatus`); qodo access-control
fail-open → fail-closed for unmapped actions. Owner-reported: added
`CREATE EXTENSION pg_trgm` to the schema snapshot (`extensions.gist_trgm_ops`
needed by `idx_products_name_trgm` on fresh applies). Folded pullfrog `5cacf72`
lint hygiene. eph synced.

Decisions: **Base UI LOCKED** as elpida's single headless primitive system
(shadcn's 2026 default; v1-stable; retire the lone `@radix-ui/react-separator`
during the ban). The legacy-primitive **ban is demoted to Priority 1** (after
the P0 functional admin — not deferred). Doc model codified in `admin.md`
§Amendments: `admin.md` + `ROADMAP.md` are hand-authored living docs (edited
inline); `set_order_status` is an existence-checked set, not a transition
validator (no-op is a harmless, intentional no-op — state machine deferred).

## [2026-07-26] update | elpida orders module + fulfilment-write hardening + docs

Built the `/elpida` Orders module on `feat/elpida-orders` (unpushed): list
(`useTable` over `public.orders`), read-only detail (`useShow` on
`vw_order_receipts` + `useList` on `vw_order_items`, one bounded read each), and
status transitions. Landed Refine per-module (core + supabase + nextjs-router +
react-table + react-hook-form); **rejected `@ferdiunal/refine-shadcn`** (Refine
v4 pin + lucide + next-themes) — shadcn hand-written. RLS: `orders_staff_read`,
`order_items_staff_read`.

**Fulfilment-write hardening:** replaced the blanket `orders_staff_write` UPDATE
policy with `public.set_order_status(order_id, status)` — `SECURITY DEFINER`,
re-checks `authorize('orders.write')`, writes only `status` to a validated
target set (processing/fulfilled/cancelled). Verified on eph: RPC status write
succeeds, arbitrary-column PATCH affects 0 rows, invalid target rejected.

**Docs:** codified the changed rules in `admin.md` §Amendments (schema fold →
`public`; Refine-vs-native/Effect boundary + 3-tier N+1 doctrine; RPC-scoped
staff writes; primitives → shadcn Base UI, legacy `banned-*`) and recorded all
Deferments; ROADMAP refreshed. Primitive ban + AGENTS.md/DESIGN.md land next
commit.

## [2026-07-26] update | alpha.3 admin foundation shipped (#136); orders batch scoped

Squash-merged the `/elpida` admin foundation to main (#136, `[skip ci]`, release
uncut — alpha.3 cuts when the admin is functional): staff RBAC folded into
`public` (`staff_members` roster, `authorize()`/`current_staff_role()`/
`post_auth_landing()`, access-token hook) with `is_admin()`/`user_role`/
`profiles.role` purged; `(elpida)` scaffold on unified DESIGN.md tokens + `cn` +
react-query + shadcn primitives; staff gate (proxy JWT edge + roster-backed
layout, instant revoke); pgvector fresh-apply fix; three-layer import-map
compliance. Owner elevated on the eph dev DB. ROADMAP refreshed: schema fold
(`public`, not a separate `admin` schema), Refine adopted per-module, version
line corrected (no `v1.0.0`; `alpha.x` → `v0.0.1-beta.0` → `v0.0.1`). Next
batch: `/elpida` orders module.

## [2026-07-24] audit | payment killswitches dead code wiring plan

Read: config/index.ts, config/schema.ts, payment-methods.tsx, checkout-flow.tsx,
payment-recovery.tsx, mpesa-payment.tsx, paypal-payment.tsx, checkout.ts,
orders.ts, mpesa/stkpush/route.ts, mpesa/callback/route.ts,
mpesa/status/route.ts, paypal/create/route.ts, paypal/capture/route.ts,
webhooks/paypal/route.ts, checkout/page.tsx. Identified 8 gaps where killswitch
flags are not checked, a bug (inverted PayPal default on line 38 of
config/index.ts), dead code (createCheckoutSession with zero callers), and Boy
Scout violations (direct zod import + duplicated getPayPalAccessToken in PayPal
webhook). Plan: `.gossip/PAYMENT_KILLSWITCHES_PLAN.md`.

## [2026-07-24] ingest | AGENTS.md core rules: inline primitives + inline motion banned

Added two Strict Anti-Patterns to AGENTS.md. (1) Inline Primitives: buttons,
links, and inputs must come from the primitive store (`src/components/ui` +
`src/components/ui/inputs`); components extend a primitive (variant/prop) rather
than re-styling raw elements, and route components are shells composing
primitives. (2) Inline Motion: all `Variants`/`Transition` come from
`src/lib/motion.ts`; extend the store if an animation is missing. Applied while
making the search bar a shell (new `Input variant="bare"`) and giving the
`Dropdown` primitive max-height + scroll.

## [2026-07-24] ingest | master execution roadmap realignment: admin alpha priority & cleanup

Realigned `ROADMAP.md` to reflect current codebase reality: summarized completed
phases and Storefront Polish items (SP1–SP8, SP10, SP12) into concise historical
milestone blocks, purged dead/orphan entries (D14
`category-showcase-dynamic.tsx` and D15 `api/orders/*`), and elevated Phase 8
(**Admin Back Office**) to `v0.0.0-alpha.3` as the active priority to deliver a
working Admin Alpha for `beta.0`. Re-ordered non-critical storefront UI polish,
Phase 11a trust copy, and Phase 7 auth UI behind Phase 8.

## [2026-07-23] ingest | payment identity and guest claims

Post-PR #129 payment hardening unified authenticated-user and guest-session
ownership checks, replaced bag-only guest merging with authenticated claiming
for all sid-owned orders, secured guest receipt access, and added
existing-account vs true-guest post-payment account routing without treating
email as ownership. Preview now resolves through VERCEL_ENV to sandbox gateway
defaults; payment error payloads parse before success schemas, each method owns
its error state, PayPal capture verifies ownership, and confirmation renders the
persisted payment method. The dev migration, generated Supabase types, focused
tests, and full storefront suite were verified; only the known order-dependent
admin test baseline remains.

## [2026-07-23] lint | preview payment lookup and CSP

Traced PR #132's exact PayPal failure to the legacy shippingAddressSchema
rejecting the canonical postal-address snapshot after checkout; no database race
existed. Unified order consumers on postalAddressSchema, removed the dead legacy
shipping form, stopped data-boundary validation failures from masquerading as
not-found, and secured payment-status lookups by caller identity. Preview CSP
now allows the complete Vercel Toolbar surface without widening production,
while analytics sources remain enabled. Preview metadata and robots now enforce
noindex/nofollow.

## [2026-07-23] lint | seed.sql db:reset store_config audit

Audited failure of `bun db:reset` during `supabase db reset`. Identified
duplicate key violation on `public.store_config_pkey` caused by migrations
populating `store_config` default rows prior to `supabase/seed.sql` running
without a corresponding `TRUNCATE` for `store_config`. Documented detailed root
cause and resolution pathways in `.gossip/SEED_RESET_AUDIT.md`. Per user
request, no code/seed modifications were made.

## See also

- [index.md](index.md) - Sitemap catalog of all wiki pages.
- [roadmap.md](roadmap.md) - Administrative overhaul roadmap.

## [2026-07-23] audit | PayPal callback redirect bug + popup non-closure

Read: capture/route.ts, create/route.ts, paypal.ts, paypal-payment.tsx,
checkout-flow.tsx, checkout/page.tsx, order-ownership.ts,
order-ownership.server.ts, session.ts, auth/index.ts, data/orders.ts,
supabase/server.ts, 05_policies.sql. Root-caused two bugs: (1) order_not_found
from RLS-enforced query in popup context missing guest cookies, (2) popup never
closed (no window.close logic). Audit artifact written, no fixes applied.

## [2026-07-23] audit | Root cause audit of PayPal redirect cookie stripping on GET capture callback

Audited capture/route.ts, session.ts, orders.ts. Found root cause: cross-site
GET redirect from PayPal strips store_session cookie, causing RLS and ownsOrder
to fail on getOrderById. Plan written in artifact.

## [2026-07-23] audit | Root cause audit of P0001 get_order_receipt_json access denial on confirmation page

Audited session.ts, orders.ts, and
20260723073000_finalize_payment_identity_security.sql. Found root cause:
store_session cookie uses secure: NODE_ENV === 'production', which causes modern
browsers on HTTPS preview deployments to reject non-secure cookies, dropping
sessionId and triggering P0001 in get_order_receipt_json. Audit artifact
written, no fixes applied.

## [2026-07-23] audit | Root cause audit of http://localhost:3000 Cross-Scheme cookie stripping on confirmation receipt

Audited getConfirmedOrder in orders.ts and get_order_receipt_json. Found root
cause: HTTPS (PayPal) to HTTP (localhost:3000) redirect causes modern browsers
to strip SameSite cookies. Capture token-binding fallback worked, but
confirmation page receipt lookup failed P0001 due to missing cookie. Plan
written in artifact.

## [2026-07-21] ingest | seo strategy

Added `wiki/seo.md` as the living SEO strategy page. Documents the DB-driven
JSON-LD architecture (all structured data emitted from `vw_*_seo_jsonld` views),
the shipped fundamentals (canonical URLs, sitemap, Open Graph, Twitter, robots,
ARIA), the Batch 2b collection-page additions, the near-term roadmap aligned to
Phases 11a/6/9/12, Kenya-specific signals (`LocalBusiness`, `hreflang="en-KE"`,
Google Business Profile), measurement stack, and blocked dependencies. Index and
see-also links updated.

## [2026-07-16] ingest | standalone migrate/ project — prompts ported from in.js

Ported interactive prompt primitives (confirm, select, textInput) from the
bundled `in.js` into `migrate/src/prompt.ts`. Integrated into CLI: `backup -i`,
`restore -i`, `init` with credential prompts. Using Bun stdin/stdout with TTY
detection, no npm prompt library.

## [2026-07-16] ingest | standalone migrate/ project spun off from scripts/migrate.ts

Created `migrate/` as a strictly typesafe standalone workspace backup/restore
tool. Uses `~/.migraterc` for config. CLI: `backup`, `restore`, `list`,
`config`, `init`. Bun APIs exclusively. Deps: `aws4fetch` only.

## [2026-07-16] ingest | migrate/ evolved to project-agnostic CLI tool

R2 storage now `projects/[project]/[package]/[key]`. New commands: `switch`,
`project`, `build`, `publish`. Auto-detects project from git remote origin.
Ports build/publish from release-cleanup, tooling configs from pedie (stripped
React). Isolated `bun check` passes with 0 errors.

## [2026-07-15] lint | bag rename + effect-ts + structured logging

Full stack order status rename `draft` → `bag`: 6 SQL files (enum, tables,
views, RPCs, seed). JSON-LD view rewritten as product-level aggregation. Guest
cart fix via `p_session_id` parameter. `src/lib/effect.ts` created with
`rpcEffect`/`runSafe` pattern and tagged errors. Structured logging added to all
RPCs and server action catch blocks. 38 TypeScript errors fixed across 7 source
files. `bun run check` passes at 0 errors in touched files. See
`.gossip/bag_rename_effect_ts_REPORT.md`.

## [2026-07-14] lint | alpha 1 storefront polish sprint completed

Completed all tasks for v3.0.0-alpha.1: removed legacy WhatsApp checkout
redirect redirect-override, cleaned up inline colors to leverage Tailwind v4
semantic design tokens, wired condition facet counters to /shop pages,
propagated hasDiscount deals toggle to sidebar filter and badge UIs, rewired all
storefront and transactional email price displays to consume formatPrice()
directly, deleted obsolete .gossip/evershop/ directory, and performed a
comprehensive wiki and master execution roadmap updates.

## [2026-07-14] ingest | review fixes and money architecture

Resolved all P0/P1 code review issues: attributes GRANT SELECT, variant selector
state inversion, condition filter scoping, discount type checks, RPC parameter
signatures, SEO view product_slug queries, and e2e test fixture columns.
Implemented Money Architecture locking numeric(12,2) database fields, Zod
coercion preprocessors, and a centralized KES formatter wired across the
storefront and emails. Synchronized the master execution roadmap.

## [2026-07-14] lint | wiki documentation sync

Synchronized `wiki/catalog.md`, `wiki/database.md`, `wiki/architecture.md`, and
`wiki/roadmap.md` to reference the renamed catalog taxonomy tables (`products`
and `product_variants` in place of legacy `product_groups` and `products`) and
updated file paths to match the correct schema migration scripts. Added the
milestone entry for Phase 10 completion.

## [2026-07-14] lint | rls grant fix — categories, collections, reviews, product_groups, profiles, offer_discounts

Added explicit `GRANT SELECT` statements in
`supabase/migrations/20260707103448_05_policies.sql` for all
storefront-accessible tables: `categories`, `collections`, `collection_items`,
`reviews`, `brands`, `products`, `offers`, `color_dictionary`, `product_groups`,
`product_group_categories`, `profiles`, `offer_discounts`. The RLS policies with
`FOR SELECT TO public` alone are insufficient — Postgres requires base table
privileges before RLS evaluation. Verified via `SET ROLE anon` queries on all 12
tables and `information_schema.role_table_grants` showing 24 rows (12 tables × 2
roles). `bun db:reset` and `bun run check` pass.

## [2026-07-14] ingest | homepage collections view fix — vw_homepage_collections item fields

Fixed `vw_homepage_collections` view in
`supabase/migrations/20260707103455_07_views.sql` to include all 16 fields from
`vw_storefront_plp` in the item JSONB objects. Both branches of the UNION ALL
(manual and automatic/flash_sale collections) were missing `brand_slug`,
`category_name`, `category_slug`, `offer_count`, `conditions`, `gallery`. This
caused Zod validation failures in `CollectionSection` (using
`publicVwStorefrontPlpRowSchema`) resulting in empty homepage collections.
Verified via `bun db:reset`, `bun db types`, direct SQL query showing all 16
fields present, and `bun run check` (0 errors).

## [2026-07-14] ingest | chunk 3.5 rpc repair and badge logic fix

Fixed `get_pdp_data` attributes type check and repaired Plural images array
alignment in get_filtered_products RPC. Adjusted the discount badge logic to
properly check active discounts in groups instead of only the cheapest.

## [2026-07-14] ingest | the great rename — chunk 1 & 2 completed

Completed the rename of the 3-level catalog hierarchy from product_groups ->
products, products -> product_variants, and product_group_categories ->
product_categories across the database layer (DDL tables, security policies,
triggers, views, RPCs, seed data) and the TypeScript data layer (schemas,
fetchers, and UI components). Verified that bun db:reset compiles and seeds
cleanly on the local container stack, all storefront unit tests pass (180/180),
and the Next.js production build compiles successfully.

## [2026-07-14] lint | pre-alpha blocker clearance

Verified B1/B2/B3 execution: all `SET search_path` across migrations now
`'public'`, three internal functions revoked (`is_admin`, `merge_guest_order`,
`session_id`), image column semantics corrected per Locked Decision 4, route
groups renamed to `_admin`/`_account` with all import paths updated. Roadmap
updated (Blockers resolved, D5/D10 resolved, Risk Matrix updated). Report:
`.gossip/prealpha_blocker_clearance_REPORT.md`.

## [2026-07-13] lint | chunk 1 database verification

Thalia post-mortem verified Storefront Refactoring Chunk 1 against local
Supabase: schema renames, new tables, PLP/homepage views, PDP/search RPCs, RLS,
and discount triggers pass; seed image/metadata backfill and two stale SQL
comments flagged. Report: `.gossip/CHUNK_1_VERIFICATION.md`. Roadmap Phase 5.1
and 5.2 Chunk 1 items checked off.

## [2026-07-12] ingest | pre-compiled database seo pipeline integration

Completed the full database-backed SEO pipeline migration across all storefront
pages, fetching pre-compiled Schema.org JSON-LD structured data directly from
Postgres database views. Rewired the checkout confirmation page
(`vw_order_seo_jsonld`), PDP page (`vw_product_seo_jsonld`), category PLP pages
(`vw_category_seo_jsonld`), and the root layout (`vw_global_seo_jsonld`),
leaving strictly the secure client-side `safeJsonLd()` XSS sanitization helper.
Resolved all three deferred Wave 1 code quality cleanups, safely parsing prefill
default addresses and order shipping addresses using
`postalAddressSchema.partial()`, and consolidating PayPal API environment
checks.

## [2026-07-12] ingest | alpha ship — config system, auth bypass, payment hardening

Architected a Zod-validated dynamic config system decoupling public
configuration from `.env` into version-controlled
`src/config/envs/{local,production}.ts`. Implemented auth bypass flag
(`config.authDisabled`) for all-guest-orders mode. Added COMPLETED status guard
and security logging to PayPal capture route. Fixed M-Pesa receipt number
survival across callback boundary via JSONB fallback lookup. Propagated actual
error types into capture redirect URLs. Migrated `RESEND_SENDER_EMAIL` from
process.env to config system. Cleaned 6 public vars from all remote Doppler
configs (dev/stg/prd) via REST API. Added roadmap milestone entry.

## [2026-07-12] ingest | database schema cleanup — security invoker + offers.is_active drop

Flipped `vw_storefront_offer_grid` to SECURITY INVOKER with a dedicated
`promotions_storefront_read` RLS policy, removing redundant `is_active` checks
from 4 joined tables. Dropped the deprecated `offers.is_active` boolean column,
consolidating into the `offer_status` enum (added `'inactive'`). Updated 3
views, 2 RPCs, 1 trigger, 1 CHECK constraint, and seed data. All validation
passes cleanly.

## [2026-07-11] ingest | phase 4 course correction and schema.org alignment

Executed the Phase 4 Course Correction in-place migration edits, renaming order
status enums to follow Schema.org guidelines ('draft', 'abandoned', 'fulfilled',
'refunded'), fixing a critical order cancellation stock restoration trigger bug,
and closing the promotion discount code propagation gap. Updated active
storefront queries and UI elements to map to the new statuses and removed
currency-specific price suffixes. All tests and Next.js production builds
compile and pass cleanly.

## [2026-07-08] ingest | read-only customer reviews and master data fetchers

Configured read-only customer reviews component with inline `ReviewStats` type
definitions and `PublicReviewsRow` properties from the synced Zod/TS
definitions. Built high-performance master fetchers `getStorefrontOffers` (with
category, brand, isSale filter support) and `getStorefrontCategories` in the
data fetching layer. Updated master execution roadmap to track milestones 3.3.4
and 3.4.1 completion.

## [2026-07-08] ingest | variant-driven seo database foundation

Moved the image column from product_groups to products, added storefront SEO
fields to products, refactored views (vw_storefront_pdp,
vw_storefront_offer_grid) to be variant-centric, migrated local seed data with
clean profiles backup restoration, and successfully regenerated type schemas
(supabase.ts, supazod.ts).

## [2026-06-30] ingest | type exorcism and generation

Regenerated Supabase types and Zod schemas locally to ingest storefront cart
view. Exorcised and rewrote the entire types/ui/ directory to purge legacy
re-export dependencies and align with raw SupaZod schemas.

## [2026-06-30] ingest | transactional data engines

Implemented storefront cart view and transactional order receipt, cart creation,
and guest cart merging RPC engines in the migration
20260628000000_phase_1_8_transactional_engines.sql.

## [2026-06-29] lint | edge case database hardening

Hardened profiles phone uniqueness constraints with trim checks, enforced landed
cost lifecycle logic, injected COALESCE array projections into public views, and
automated PostgREST numeric and integer preprocessor injection in
src/schemas/supazod.ts.

## [2026-06-28] ingest | database documentation sync

Synced system database documentation pages (`wiki/database.md`,
`wiki/catalog.md`, `wiki/logistics.md`) to reflect the finalized Pedie 3.0
schemas, enums, triggers, security policies, and high-performance views
implemented in Phase 1 database migrations.

## [2026-06-28] lint | database documentation audit

Audited database documentation pages to resolve legacy schema contradictions
(`listings`/`products` to `product_groups`/`products`/`offers` mapping), pruned
legacy trigger/enum/table definitions, and added precise relative file paths and
line reference links for compliance verification.

## [2026-06-27] ingest | pricing boundary clamp and migration security tests

Clamped the storefront checkout-price formula in
`supabase/migrations/20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql`
so half-hundred boundaries (e.g. KES 1050) can no longer round above the
original retail or sale price. Updated `wiki/catalog.md` to document the
`LEAST(..., source)` boundary guard. Added co-located static coverage for the
security-critical foundation core and transactional trigger migrations,
asserting privilege protection, RLS enablement, and promotion/stock guard
patterns.

## [2026-06-27] ingest | database security & integrity hardening completed

Audited and consolidated Phase 1.7 security hardening and database integrity
rules directly into the first eight migration files (making them fully
born-secure on execution). Revoked execution rights on SECURITY DEFINER triggers
from `PUBLIC`, set explicit search paths (`search_path = ''`), split hybrid cart
policies to support safe guest tracking under `TO public`, added strict CHECK
constraints on the `promotions` rules engine, converted order/item totals to
stored generated columns, and isolated admin views with explicit
`public.is_admin()` constraints. Aligned `wiki/roadmap.md` and logging.

## [2026-06-27] ingest | database flattened views completed

Audited and validated the implemented Phase 1.6 database views
`vw_storefront_offers` and `vw_admin_offers_grid`. Logged performance
optimizations via bypass of RLS N+1 row evaluation for public storefront reads,
and strict information security confining margins and sensitive landed cost
metrics strictly to administrative permissions via caller-security base tables.
Aligned the master execution roadmap in `wiki/roadmap.md` and finalized the
database bootstrap milestone.

## [2026-06-27] ingest | database transactional triggers completed

Audited and validated the implemented Phase 1.5.1 database transactional
triggers. Logged PL/pgSQL stock decrement and promotion usage tracking trigger
definitions, noting how exclusive row-level locking via `SELECT ... FOR UPDATE`
prevents concurrency double-sell race conditions. Blueprinted the Phase 1.6
database views for high-performance storefront and admin querying. Aligned the
master execution roadmap in `wiki/roadmap.md`.

## [2026-06-26] ingest | database orders engine migration completed

Audited and validated the implemented Phase 1.5 database Promotions & Order
Engine. Logged Schema.org Order enum, promotions table structure (noting strict
Admin-only RLS policy), and orders snapshot columns in the validation report.
Blueprinted the Phase 1.5.1 Transactional Triggers with concurrency prevention
locks. Aligned the master execution roadmap in `wiki/roadmap.md`.

## [2026-06-26] ingest | database cart engine migration completed

Audited and validated the implemented Phase 1.4 database-backed Cart Engine.
Logged exact schemas, unique index constraints, performance indexing, and
unified RLS session structures handling both authenticated and anonymous guest
profiles in the validation report. Aligned the master execution roadmap in
`wiki/roadmap.md` with completed realities and proposed downstream development
sequence.

## [2026-06-26] ingest | database eav engine migration completed

Audited and validated the implemented Phase 1.3 Entity-Attribute-Value (EAV)
engine. Logged exact constraints such as the unique constraint
`UNIQUE (product_id, attribute_id)`, RLS security policies, and recursive
performance overhead in the validation report. Aligned the master execution
roadmap in `wiki/roadmap.md` with completed realities.

## [2026-06-26] ingest | database core foundation completed

Audited and verified the implemented Phase 1 base schema foundation in the
pristine database environment. Logged exact constraints, triggers, indexes, and
RLS policies in the execution report. Aligned the master execution roadmap in
`wiki/roadmap.md` with current reality and clean-slate downstream consequences.

## [2026-06-26] ingest | git publishing sub-command refactoring

Refactored the monolithic git command into a modular architecture: /commit
(local-only iterative flow), /publish (remote push and PR flow), and /flow (full
classical end-to-end automation flow). Updated SKILL.md and AGENTS.md
accordingly.

## [2026-06-25] lint | workspace migration and security audit

## [2026-06-25] ingest | custom automation skills

Designed and implemented custom developer workspace automation skills (/migrate,
/commit, /scaffold, and /sitemap) in the .agents/skills/ directory. Created a
Bun-native migration script for Cloudflare R2 backup/restore, and updated
AGENTS.md guidelines.

## [2026-06-24] ingest | pedie 3.0 master execution roadmap

Synthesized four `.gossip/` reconnaissance audits into a comprehensive 5-phase
master roadmap at `wiki/roadmap.md`. Archived the legacy roadmap to
`.archive/roadmap-archive.md`. Phases cover database schema migration, type
alignment, admin control plane, storefront SEO JSON-LD, and hybrid cart/checkout
pipeline.

## [2026-06-21] ingest | .99 pricing rounding trigger

## [2026-06-20] lint | straggler colocation and transition to ephemeral reporting

## [2026-06-20] ingest | wiki-assimilation

Assimilated fragmented legacy documentation into the new structured root-level
`wiki/` directory:

- Created sitemap catalog `wiki/index.md`.
- Created operations log `wiki/log.md`.
- Migrated legacy `docs/ROADMAP.md` to `wiki/roadmap.md` (evicted completed
  phases/detours to `.archive/roadmap-archive.md` to stay under 254 lines).
- Migrated catalog systems to `wiki/catalog.md`.
- Migrated database and migration systems to `wiki/database.md`.
- Migrated application architecture and typing boundaries to
  `wiki/architecture.md`.
- Migrated styling and design tokens to `wiki/design.md`.
- Migrated transaction ledgers and fulfillment workflows to `wiki/logistics.md`.
- Relocated business plan to `.github/business-plan.md`.
- Restructured README.md with centered badge and quote tags.
- Deprecated and removed all files under the legacy `docs/` directory and root
  `REPORT.md`.
- Configured Husky hook to auto-generate project tree under `wiki/tree.md`.
