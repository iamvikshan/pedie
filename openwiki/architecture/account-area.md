---
type: Reference
title: The account area — guests included
description:
  Wishlists and reviews, and the account surface that hosts them. Records the
  guest-first ownership model both share with the bag, and why signing up must
  be a promotion of state the shopper already has rather than a gate in front of
  it.
tags: [account, wishlist, reviews, guests, session, ownership, spec]
---

# The account area — guests included

**Status:** specced, not built. Written because the offer card design reserves
slots for both and building either inside that slice would scope-creep it.
Nothing here is faked in the meantime (unbuilt wishlist/review slots stay
omitted until this slice ships).

## The account exists for signed-out shoppers too

The account area is available to **guests and authenticated users alike**, and
is mostly read-only for guests — functional, not a teaser. A guest can hold a
bag, a wishlist and (once they have bought) a review.

The point is the sign-up flow. If a guest's state lives only in front of a login
wall, creating an account is a cost paid before any value. If the state already
exists and signing up **promotes** it — same rows, now owned by a `user_id`
instead of a session — then account creation is a formality performed on
something the shopper can already see, and they arrive with their history
intact.

**The bag already works this way**, and it is the model to copy rather than
reinvent: `orders` carries both `user_id` and `sid`, and every ownership check
reads either `user_id = auth.uid() OR sid = p_session_id` (read/claim) or
`user_id = auth.uid() OR (user_id IS NULL AND sid = p_session_id)` (scoped guest
writes like `apply_bag_coupon` — the form wishlists and reviews should copy).
the same shape. One consequence worth stating: a promotion step must exist and
must be idempotent — sign-in has to adopt the session's rows without duplicating
them if the user already had some.

## Wishlist

Follows the bag's flow deliberately, because the bag's flow is proven:

- A row per `(owner, offer_id)`, owner being `user_id` or `sid`.
- **Wishing is per OFFER, not per product.** The card is one offer; a shopper
  wanting the 256GB excellent unit at 84,399 has not asked for the product.
- Toggle semantics, same as the bag: the same control adds and removes, and the
  card reflects membership from one source rather than keeping its own copy.
- **The heart never blocks.** Unlike the bag, a wishlist has no stock or
  bag-type rules, so every offer type can be wished — including affiliate and
  offsite, which cannot be bagged. That is a feature: it is how a shopper tracks
  an off-platform unit.

Open: whether the wishlist has its own page or lives as a tab of the account
area, and whether a wished offer that later sells out is removed or marked.

## Reviews

**Verified, or not shown.** A review requires proof the reviewer paid for and
received (or is processing) the thing: item ownership via the order's `user_id`
or `sid`, **and** an order status of `processing` or `fulfilled` (excluding
unpaid `bag`, `payment_due`, `cancelled`, and `refunded` orders). A guest who
completed a purchase with a session can review; a visitor who only added to a
bag or abandoned payment cannot. If an order is later `refunded`, existing
reviews remain visible only when policy explicitly allows post-refund reviews
(otherwise hide or unpublish them alongside the refund transition).

That gives the review table a foreign key to the order item, not merely to the
offer, so the claim "verified purchase" is structural rather than a flag someone
could set.

**Unrated is not zero.** The card shows a rating only when reviews exist. An
offer with none is _not rated yet_, and rendering four grey stars or `0.0` would
be the page asserting a judgement nobody made — the same class of untruth as the
condition chips quoting a price they could not deliver.

The zero state still has to hold the row's height so the grid does not shift
when one card has reviews and its neighbour does not. **What occupies that space
is undecided** — the candidates are a per-offer fact the DB already holds
(battery health, warranty months, what is in the box) rather than an empty
placeholder, since a fact is worth more than a gap.

Open: whether a review attaches to the offer or the product. Per-offer is
truthful (this unit, this grade) but fragments the count; per-product aggregates
better but lets a review of a `for_parts` unit colour a `brand new` one. Leaning
per-offer for the write and per-product for an aggregate display, but that is a
decision, not a conclusion.

## Seeding

eph has no reviews. Whatever shape lands needs seed rows before the card's
rating slot can be looked at honestly — an unrated catalogue would make the zero
state the only state anyone ever sees, and the populated state would ship
unexamined.
