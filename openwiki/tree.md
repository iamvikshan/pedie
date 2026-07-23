---
type: Reference
title: Project Directory Tree
description: Directory tree of tracked files in this repository.
tags: [directory-tree, repository-structure]
---

# Project Directory Tree

Below is the directory tree of tracked files in this repository:

```
.
|-- ARCHITECTURE.md
|-- CLAUDE.md
|-- DESIGN.md
|-- ROADMAP.md
|-- bucket
|   |-- brands
|   |   |-- apple-13.webp
|   |   |-- canon-wordmark-1.webp
|   |   |-- google-g-2015.webp
|   |   |-- gopro-hero.webp
|   |   |-- jbl-2.webp
|   |   |-- lenovo-logo-2015.webp
|   |   |-- microsoft-5.webp
|   |   |-- nikon-2.webp
|   |   |-- nintendo-2.webp
|   |   |-- samsung-8.webp
|   |   |-- sony-logo-1.webp
|   |   `-- valve-4.webp
|   |-- categories
|   |   |-- accessories.webp
|   |   |-- audio.webp
|   |   |-- computer-accessories.webp
|   |   |-- desktop-computers.webp
|   |   |-- earphones.webp
|   |   |-- gaming-accessories.webp
|   |   |-- gaming.webp
|   |   |-- headphones.webp
|   |   |-- laptops.webp
|   |   |-- phone-accessories.webp
|   |   |-- smartphones.webp
|   |   |-- speakers.webp
|   |   |-- tablet-accessories.webp
|   |   |-- tablets.webp
|   |   `-- wearables.webp
|   `-- products
|       |-- galaxy-s24
|       |   |-- galaxy-s24-ultra-black-0.webp
|       |   |-- galaxy-s24-ultra-black-1.webp
|       |   `-- galaxy-s24-ultra-black-2.webp
|       `-- iphone-15
|           |-- iphone-15-black-0.webp
|           |-- iphone-15-black-1.webp
|           |-- iphone-15-black-2.webp
|           |-- iphone-15-blue-0.webp
|           |-- iphone-15-blue-1.webp
|           |-- iphone-15-blue-2.webp
|           |-- iphone-15-green-0.webp
|           |-- iphone-15-green-1.webp
|           |-- iphone-15-green-2.webp
|           |-- iphone-15-pink-0.webp
|           |-- iphone-15-pink-1.webp
|           |-- iphone-15-pink-2.webp
|           |-- iphone-15-plus-black-0.webp
|           |-- iphone-15-plus-black-1.webp
|           |-- iphone-15-plus-black-2.webp
|           |-- iphone-15-plus-blue-0.webp
|           |-- iphone-15-plus-blue-1.webp
|           |-- iphone-15-plus-blue-2.webp
|           |-- iphone-15-plus-green-0.webp
|           |-- iphone-15-plus-green-1.webp
|           |-- iphone-15-plus-green-2.webp
|           |-- iphone-15-plus-pink-0.webp
|           |-- iphone-15-plus-pink-1.webp
|           |-- iphone-15-plus-pink-2.webp
|           |-- iphone-15-plus-yellow-0.webp
|           |-- iphone-15-plus-yellow-1.webp
|           |-- iphone-15-plus-yellow-2.webp
|           |-- iphone-15-pro-black-0.webp
|           |-- iphone-15-pro-black-1.webp
|           |-- iphone-15-pro-black-2.webp
|           |-- iphone-15-pro-blue-0.webp
|           |-- iphone-15-pro-blue-1.webp
|           |-- iphone-15-pro-blue-2.webp
|           |-- iphone-15-pro-grey-0.webp
|           |-- iphone-15-pro-grey-1.webp
|           |-- iphone-15-pro-grey-2.webp
|           |-- iphone-15-pro-max-black-0.webp
|           |-- iphone-15-pro-max-black-1.webp
|           |-- iphone-15-pro-max-black-2.webp
|           |-- iphone-15-pro-max-blue-0.webp
|           |-- iphone-15-pro-max-blue-1.webp
|           |-- iphone-15-pro-max-blue-2.webp
|           |-- iphone-15-pro-max-grey-0.webp
|           |-- iphone-15-pro-max-grey-1.webp
|           |-- iphone-15-pro-max-grey-2.webp
|           |-- iphone-15-pro-max-white-0.webp
|           |-- iphone-15-pro-max-white-1.webp
|           |-- iphone-15-pro-max-white-2.webp
|           |-- iphone-15-pro-white-0.webp
|           |-- iphone-15-pro-white-1.webp
|           |-- iphone-15-pro-white-2.webp
|           |-- iphone-15-yellow-0.webp
|           |-- iphone-15-yellow-1.webp
|           `-- iphone-15-yellow-2.webp
|-- bun.lock
|-- bunfig.toml
|-- next.config.ts
|-- package.json
|-- playwright.config.ts
|-- postcss.config.mjs
|-- public
|   `-- images
|       |-- hero
|       |   |-- laptops.jpg
|       |   |-- smartphones.jpg
|       |   `-- warranty.jpg
|       |-- listings
|       |   `-- apple-iphone-15-1.jpg
|       |-- mpesa.svg
|       |-- paypal.svg
|       `-- pedie-logo.svg
|-- scripts
|   |-- agents.sh
|   |-- cron-backup.sh
|   |-- deploy.sh
|   |-- migrate.ts
|   |-- mock-mpesa-callback.ts
|   |-- supabase.sh
|   |-- testing.d.ts
|   `-- translate-profiles.ts
|-- src
|   |-- app
|   |   |-- (auth)
|   |   |   `-- auth
|   |   |       |-- _components
|   |   |       |   |-- auth-portal.tsx
|   |   |       |   |-- google-icon.tsx
|   |   |       |   |-- signin-form.test.tsx
|   |   |       |   |-- signin-form.tsx
|   |   |       |   |-- signup-form.test.tsx
|   |   |       |   `-- signup-form.tsx
|   |   |       |-- callback
|   |   |       |   `-- route.ts
|   |   |       `-- page.tsx
|   |   |-- (checkout)
|   |   |   |-- checkout
|   |   |   |   |-- _components
|   |   |   |   |   |-- checkout-flow.tsx
|   |   |   |   |   |-- checkout-trust.tsx
|   |   |   |   |   |-- contact-shipping-form.test.tsx
|   |   |   |   |   |-- contact-shipping-form.tsx
|   |   |   |   |   |-- coupon-input.test.tsx
|   |   |   |   |   |-- coupon-input.tsx
|   |   |   |   |   |-- inline-sign-in.test.tsx
|   |   |   |   |   |-- inline-sign-in.tsx
|   |   |   |   |   |-- mpesa-payment.test.tsx
|   |   |   |   |   |-- mpesa-payment.tsx
|   |   |   |   |   |-- order-summary.tsx
|   |   |   |   |   |-- payment-methods.test.tsx
|   |   |   |   |   |-- payment-methods.tsx
|   |   |   |   |   |-- payment-recovery.test.tsx
|   |   |   |   |   |-- payment-recovery.tsx
|   |   |   |   |   `-- paypal-payment.tsx
|   |   |   |   |-- confirmation
|   |   |   |   |   |-- _components
|   |   |   |   |   |   |-- guest-account-access.test.tsx
|   |   |   |   |   |   `-- guest-account-access.tsx
|   |   |   |   |   |-- page.seo.spec.ts
|   |   |   |   |   |-- page.test.tsx
|   |   |   |   |   `-- page.tsx
|   |   |   |   |-- page.spec.ts
|   |   |   |   `-- page.tsx
|   |   |   `-- layout.tsx
|   |   |-- (store)
|   |   |   |-- _components
|   |   |   |   |-- active-filters.tsx
|   |   |   |   |-- bag-contents-sync.tsx
|   |   |   |   |-- bag-drawer.tsx
|   |   |   |   |-- bag-item.tsx
|   |   |   |   |-- bag-section.tsx
|   |   |   |   |-- bag-summary.tsx
|   |   |   |   |-- beta-warning.tsx
|   |   |   |   |-- breadcrumbs.tsx
|   |   |   |   |-- catalog-card.tsx
|   |   |   |   |-- catalog-carousel.tsx
|   |   |   |   |-- catalog-grid.tsx
|   |   |   |   |-- catalog-page-layout.tsx
|   |   |   |   |-- category-nav-server.tsx
|   |   |   |   |-- category-nav-skeleton.tsx
|   |   |   |   |-- category-nav.tsx
|   |   |   |   |-- category-scroller.tsx
|   |   |   |   |-- category-showcase.tsx
|   |   |   |   |-- collection-section.tsx
|   |   |   |   |-- condition-badge.tsx
|   |   |   |   |-- countdown-timer.tsx
|   |   |   |   |-- error-boundary.tsx
|   |   |   |   |-- filter-checkbox.tsx
|   |   |   |   |-- filter-section.tsx
|   |   |   |   |-- filter-sidebar.tsx
|   |   |   |   |-- footer-newsletter.tsx
|   |   |   |   |-- footer.tsx
|   |   |   |   |-- glass-popout.tsx
|   |   |   |   |-- grading-explainer.tsx
|   |   |   |   |-- header-actions.tsx
|   |   |   |   |-- header-scroll.tsx
|   |   |   |   |-- header.tsx
|   |   |   |   |-- hero-banner-skeleton.tsx
|   |   |   |   |-- hero-banner.tsx
|   |   |   |   |-- layout-scroller.tsx
|   |   |   |   |-- mega-menu.tsx
|   |   |   |   |-- mobile-drawer.tsx
|   |   |   |   |-- mobile-menu-controller.tsx
|   |   |   |   |-- mobile-menu-server.tsx
|   |   |   |   |-- pagination.tsx
|   |   |   |   |-- pedie-promise.tsx
|   |   |   |   |-- popular-categories-skeleton.tsx
|   |   |   |   |-- popular-categories.tsx
|   |   |   |   |-- price-display.tsx
|   |   |   |   |-- product-card-skeleton.tsx
|   |   |   |   |-- product-card.tsx
|   |   |   |   |-- product-carousel-skeleton.tsx
|   |   |   |   |-- product-page-skeleton.tsx
|   |   |   |   |-- product-stack.tsx
|   |   |   |   |-- promise-card.tsx
|   |   |   |   |-- radio.tsx
|   |   |   |   |-- range-slider.tsx
|   |   |   |   |-- search-bar.tsx
|   |   |   |   |-- section.tsx
|   |   |   |   |-- shop-grid-skeleton.tsx
|   |   |   |   |-- shop-hero.tsx
|   |   |   |   |-- shop-page-skeleton.tsx
|   |   |   |   |-- sibling-picker.tsx
|   |   |   |   |-- social-proof-skeleton.tsx
|   |   |   |   |-- social-proof.tsx
|   |   |   |   |-- sort-dropdown.tsx
|   |   |   |   |-- sustainability-section.tsx
|   |   |   |   |-- swatch.tsx
|   |   |   |   |-- tech-essentials-tabs.tsx
|   |   |   |   |-- toaster.tsx
|   |   |   |   |-- trust-badges.tsx
|   |   |   |   `-- user-entry-link.tsx
|   |   |   |-- about
|   |   |   |   `-- page.tsx
|   |   |   |-- blog
|   |   |   |   `-- page.tsx
|   |   |   |-- careers
|   |   |   |   `-- page.tsx
|   |   |   |-- contact
|   |   |   |   `-- page.tsx
|   |   |   |-- cookies
|   |   |   |   `-- page.tsx
|   |   |   |-- faq
|   |   |   |   `-- page.tsx
|   |   |   |-- layout.tsx
|   |   |   |-- loading.tsx
|   |   |   |-- orders
|   |   |   |   `-- [id]
|   |   |   |       |-- page.spec.ts
|   |   |   |       `-- page.tsx
|   |   |   |-- page.seo.spec.ts
|   |   |   |-- page.spec.ts
|   |   |   |-- page.tsx
|   |   |   |-- privacy
|   |   |   |   |-- page.spec.ts
|   |   |   |   `-- page.tsx
|   |   |   |-- products
|   |   |   |   `-- [slug]
|   |   |   |       |-- _components
|   |   |   |       |   |-- add-to-bag.tsx
|   |   |   |       |   |-- checkout-module.tsx
|   |   |   |       |   |-- customer-reviews.tsx
|   |   |   |       |   |-- image-gallery.tsx
|   |   |   |       |   |-- includes-list.tsx
|   |   |   |       |   |-- offer-metadata.tsx
|   |   |   |       |   |-- product-deep-dive.tsx
|   |   |   |       |   |-- product-detail-client.tsx
|   |   |   |       |   |-- product-page-layout.tsx
|   |   |   |       |   |-- similar-offers.tsx
|   |   |   |       |   `-- variant-selector.tsx
|   |   |   |       |-- loading.tsx
|   |   |   |       |-- page.seo.spec.ts
|   |   |   |       |-- page.spec.ts
|   |   |   |       `-- page.tsx
|   |   |   |-- quality
|   |   |   |   |-- page.spec.ts
|   |   |   |   `-- page.tsx
|   |   |   |-- repairs
|   |   |   |   |-- page.spec.ts
|   |   |   |   `-- page.tsx
|   |   |   |-- returns
|   |   |   |   `-- page.tsx
|   |   |   |-- search
|   |   |   |   |-- loading.tsx
|   |   |   |   |-- page.spec.ts
|   |   |   |   `-- page.tsx
|   |   |   |-- shipping
|   |   |   |   `-- page.tsx
|   |   |   |-- shop
|   |   |   |   |-- [slug]
|   |   |   |   |   |-- loading.tsx
|   |   |   |   |   |-- page.seo.spec.ts
|   |   |   |   |   |-- page.spec.ts
|   |   |   |   |   `-- page.tsx
|   |   |   |   |-- collection
|   |   |   |   |   `-- [slug]
|   |   |   |   |       |-- page.spec.ts
|   |   |   |   |       `-- page.tsx
|   |   |   |   |-- loading.tsx
|   |   |   |   |-- page.spec.ts
|   |   |   |   `-- page.tsx
|   |   |   |-- story
|   |   |   |   `-- page.tsx
|   |   |   |-- sustainability
|   |   |   |   `-- page.tsx
|   |   |   |-- terms
|   |   |   |   `-- page.tsx
|   |   |   |-- track
|   |   |   |   `-- page.tsx
|   |   |   `-- trade-in
|   |   |       |-- page.spec.ts
|   |   |       `-- page.tsx
|   |   |-- _account
|   |   |   `-- account
|   |   |       |-- _components
|   |   |       |   |-- action-card.tsx
|   |   |       |   |-- actions-grid.tsx
|   |   |       |   |-- address.tsx
|   |   |       |   |-- back.tsx
|   |   |       |   |-- client.tsx
|   |   |       |   |-- dock.tsx
|   |   |       |   |-- hero-pattern.tsx
|   |   |       |   |-- hero-shell.tsx
|   |   |       |   |-- hero.tsx
|   |   |       |   |-- impact.tsx
|   |   |       |   |-- mobile-profile.tsx
|   |   |       |   |-- profile-stat-card.tsx
|   |   |       |   |-- recent-orders.tsx
|   |   |       |   |-- role-badge.tsx
|   |   |       |   `-- spinner.tsx
|   |   |       |-- layout.tsx
|   |   |       |-- orders
|   |   |       |   |-- [id]
|   |   |       |   |   `-- page.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- page.test.tsx
|   |   |       |-- page.tsx
|   |   |       `-- settings
|   |   |           |-- _components
|   |   |           |   `-- profile-form.tsx
|   |   |           `-- page.tsx
|   |   |-- _admin
|   |   |   `-- admin
|   |   |       |-- _components
|   |   |       |   |-- admin-page-layout.tsx
|   |   |       |   |-- admin-pagination.tsx
|   |   |       |   |-- admin-user-menu-dropdown.tsx
|   |   |       |   |-- admin-workspace-shell.tsx
|   |   |       |   |-- brand-form.tsx
|   |   |       |   |-- category-form.tsx
|   |   |       |   |-- command-palette.tsx
|   |   |       |   |-- data-table-pagination.tsx
|   |   |       |   |-- data-table.tsx
|   |   |       |   |-- glass-modal.tsx
|   |   |       |   |-- grid-bulk-action-dock.tsx
|   |   |       |   |-- grid-search-input.tsx
|   |   |       |   |-- kpi-cards.tsx
|   |   |       |   |-- listing-form.tsx
|   |   |       |   |-- pim-trigger.tsx
|   |   |       |   |-- product-form.tsx
|   |   |       |   |-- recent-orders.tsx
|   |   |       |   |-- revenue-chart.tsx
|   |   |       |   |-- sidebar.tsx
|   |   |       |   |-- table-utils.tsx
|   |   |       |   |-- telemetry-terminal.tsx
|   |   |       |   `-- universal-importer.tsx
|   |   |       |-- _store
|   |   |       |   `-- sourcingStore.ts
|   |   |       |-- brands
|   |   |       |   |-- brands-grid-client.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- categories
|   |   |       |   |-- client.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- color-dictionary
|   |   |       |   `-- page.tsx
|   |   |       |-- customers
|   |   |       |   |-- _components
|   |   |       |   |   `-- customer-role-switcher.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- customers-grid-client.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- delivery-zones
|   |   |       |   `-- page.tsx
|   |   |       |-- import-metadata
|   |   |       |   `-- page.tsx
|   |   |       |-- layout.test.tsx
|   |   |       |-- layout.tsx
|   |   |       |-- listings
|   |   |       |   |-- _components
|   |   |       |   |   |-- sourcing-importer.tsx
|   |   |       |   |   `-- sourcing-trigger.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- listings-grid-client.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- logistics
|   |   |       |   `-- page.tsx
|   |   |       |-- media
|   |   |       |   |-- _components
|   |   |       |   |   |-- asset-card.tsx
|   |   |       |   |   |-- media-view-controller.tsx
|   |   |       |   |   |-- reconciliation-dashboard.tsx
|   |   |       |   |   |-- rename-button.tsx
|   |   |       |   |   `-- smart-uploader.tsx
|   |   |       |   |-- client.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- maintenance-columns.tsx
|   |   |       |   |-- media-grid-client.tsx
|   |   |       |   |-- new
|   |   |       |   |   `-- page.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- new
|   |   |       |   |-- drafts
|   |   |       |   |   |-- client.tsx
|   |   |       |   |   `-- page.tsx
|   |   |       |   |-- loaders
|   |   |       |   |   |-- create-brand-client.tsx
|   |   |       |   |   |-- create-brand-loader.tsx
|   |   |       |   |   |-- create-category-client.tsx
|   |   |       |   |   |-- create-category-loader.tsx
|   |   |       |   |   |-- create-listing-client.tsx
|   |   |       |   |   |-- create-listing-loader.tsx
|   |   |       |   |   |-- create-product-client.tsx
|   |   |       |   |   `-- create-product-loader.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- newsletter
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- newsletter-grid-client.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- orders
|   |   |       |   |-- _components
|   |   |       |   |   |-- order-status-updater.tsx
|   |   |       |   |   `-- tracking-form.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- orders-grid-client.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- page.test.tsx
|   |   |       |-- page.tsx
|   |   |       |-- products
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   |-- page.tsx
|   |   |       |   `-- products-grid-client.tsx
|   |   |       |-- promotions
|   |   |       |   `-- page.tsx
|   |   |       |-- reviews
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   |-- page.tsx
|   |   |       |   `-- reviews-grid-client.tsx
|   |   |       |-- suppliers
|   |   |       |   `-- page.tsx
|   |   |       |-- sync
|   |   |       |   |-- _components
|   |   |       |   |   |-- sync-log.tsx
|   |   |       |   |   `-- sync-status.tsx
|   |   |       |   |-- page.test.tsx
|   |   |       |   `-- page.tsx
|   |   |       `-- transactions
|   |   |           `-- page.tsx
|   |   |-- api
|   |   |   |-- admin
|   |   |   |   |-- brands
|   |   |   |   |   |-- [id]
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- categories
|   |   |   |   |   |-- [id]
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- customers
|   |   |   |   |   |-- [id]
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- listings
|   |   |   |   |   |-- [id]
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   |-- preview
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- newsletter
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- orders
|   |   |   |   |   |-- [id]
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- products
|   |   |   |   |   |-- [id]
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- route.ts
|   |   |   |   |-- reviews
|   |   |   |   |   `-- route.ts
|   |   |   |   `-- upload
|   |   |   |       `-- route.ts
|   |   |   |-- email
|   |   |   |   `-- send
|   |   |   |       `-- route.ts
|   |   |   |-- newsletter
|   |   |   |   `-- route.ts
|   |   |   |-- payments
|   |   |   |   |-- mpesa
|   |   |   |   |   |-- callback
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   |-- status
|   |   |   |   |   |   |-- route.test.ts
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- stkpush
|   |   |   |   |       |-- route.test.ts
|   |   |   |   |       `-- route.ts
|   |   |   |   `-- paypal
|   |   |   |       |-- capture
|   |   |   |       |   |-- route.test.ts
|   |   |   |       |   `-- route.ts
|   |   |   |       |-- create
|   |   |   |       |   |-- route.test.ts
|   |   |   |       |   `-- route.ts
|   |   |   |       `-- status
|   |   |   |           |-- route.test.ts
|   |   |   |           `-- route.ts
|   |   |   |-- revalidate
|   |   |   |   `-- route.ts
|   |   |   |-- search
|   |   |   |   `-- suggestions
|   |   |   |       `-- route.ts
|   |   |   |-- sync
|   |   |   |   `-- route.ts
|   |   |   `-- webhooks
|   |   |       `-- paypal
|   |   |           `-- route.ts
|   |   |-- globals.css
|   |   |-- icon.tsx
|   |   |-- layout.tsx
|   |   |-- not-found.tsx
|   |   |-- opengraph-image.tsx
|   |   |-- robots.ts
|   |   |-- sitemap.ts
|   |   `-- twitter-image.tsx
|   |-- components
|   |   |-- orders
|   |   |   |-- order-items.tsx
|   |   |   `-- status-timeline.tsx
|   |   `-- ui
|   |       |-- alert.tsx
|   |       |-- badge.tsx
|   |       |-- brand-logos.tsx
|   |       |-- button.tsx
|   |       |-- card-shell.tsx
|   |       |-- empty-state.tsx
|   |       |-- glass-dock.tsx
|   |       |-- glass-drawer.tsx
|   |       |-- identicon.tsx
|   |       |-- inputs
|   |       |   |-- checkbox.tsx
|   |       |   |-- dropdown.tsx
|   |       |   |-- field.tsx
|   |       |   `-- textarea.tsx
|   |       |-- list-tile.tsx
|   |       |-- logo.tsx
|   |       |-- overlay.tsx
|   |       |-- slider.tsx
|   |       |-- step-indicator.tsx
|   |       |-- theme-toggle.test.tsx
|   |       |-- theme-toggle.tsx
|   |       |-- ui.test.tsx
|   |       `-- user-anchor.tsx
|   |-- config
|   |   |-- counties.ts
|   |   |-- csp.test.ts
|   |   |-- csp.ts
|   |   |-- environment.test.ts
|   |   |-- environment.ts
|   |   |-- envs
|   |   |   |-- local.ts
|   |   |   |-- preview.ts
|   |   |   |-- production.ts
|   |   |   `-- utils.ts
|   |   |-- hero.ts
|   |   |-- index.ts
|   |   |-- promises.ts
|   |   `-- schema.ts
|   |-- emails
|   |   |-- DeliveryConfirmationEmail.tsx
|   |   |-- OrderCancelledEmail.tsx
|   |   |-- OrderConfirmationEmail.tsx
|   |   |-- PaymentConfirmationEmail.tsx
|   |   |-- RefundConfirmationEmail.tsx
|   |   |-- ShippingUpdateEmail.tsx
|   |   `-- WelcomeEmail.tsx
|   |-- hooks
|   |   |-- useAdminOverlay.ts
|   |   |-- useClickOutside.ts
|   |   |-- useDismiss.ts
|   |   |-- useGridSearch.ts
|   |   |-- useGridSelection.ts
|   |   |-- useMediaQuery.ts
|   |   |-- useNewsletter.ts
|   |   |-- useScrollDirection.ts
|   |   `-- useSwipeCycler.ts
|   |-- lib
|   |   |-- actions
|   |   |   |-- admin
|   |   |   |   |-- listings.ts
|   |   |   |   |-- media.ts
|   |   |   |   |-- offers.ts
|   |   |   |   |-- pim
|   |   |   |   |   |-- index.ts
|   |   |   |   |   |-- mediaProcessor.ts
|   |   |   |   |   `-- schemas.ts
|   |   |   |   |-- reconciliation.ts
|   |   |   |   `-- sourcing.ts
|   |   |   |-- checkout.ts
|   |   |   |-- order-claim.ts
|   |   |   `-- orders.ts
|   |   |-- admin
|   |   |   |-- export.ts
|   |   |   |-- formatDate.ts
|   |   |   `-- r2Edge.ts
|   |   |-- api
|   |   |   `-- handler.ts
|   |   |-- auth
|   |   |   |-- admin.ts
|   |   |   |-- adminActionGuard.ts
|   |   |   |-- adminGuard.ts
|   |   |   |-- index.ts
|   |   |   `-- roles.ts
|   |   |-- data
|   |   |   |-- admin
|   |   |   |   |-- admin.test.ts
|   |   |   |   |-- audit.test.ts
|   |   |   |   |-- audit.ts
|   |   |   |   |-- customers.ts
|   |   |   |   |-- dashboard.ts
|   |   |   |   |-- index.ts
|   |   |   |   |-- inventory.ts
|   |   |   |   |-- orders.ts
|   |   |   |   |-- sourcing
|   |   |   |   |   |-- backmarket.ts
|   |   |   |   |   |-- firecrawl.ts
|   |   |   |   |   |-- index.ts
|   |   |   |   |   |-- jiji.ts
|   |   |   |   |   |-- mpb.ts
|   |   |   |   |   |-- reebelo.ts
|   |   |   |   |   `-- swappa.ts
|   |   |   |   `-- system.ts
|   |   |   |-- brands.test.ts
|   |   |   |-- brands.ts
|   |   |   |-- categories.test.ts
|   |   |   |-- categories.ts
|   |   |   |-- collections.test.ts
|   |   |   |-- collections.ts
|   |   |   |-- filters.ts
|   |   |   |-- offers.ts
|   |   |   |-- orders.ts
|   |   |   |-- reviews.ts
|   |   |   |-- search.ts
|   |   |   |-- seo.test.ts
|   |   |   `-- seo.ts
|   |   |-- effect.ts
|   |   |-- email
|   |   |   |-- account-action.test.ts
|   |   |   |-- account-action.ts
|   |   |   |-- client.ts
|   |   |   |-- payment-confirmation.ts
|   |   |   `-- send.ts
|   |   |-- format
|   |   |   |-- price.test.ts
|   |   |   `-- price.ts
|   |   |-- format.ts
|   |   |-- motion.test.ts
|   |   |-- motion.ts
|   |   |-- order-claim.ts
|   |   |-- order-ownership.server.ts
|   |   |-- order-ownership.test.ts
|   |   |-- order-ownership.ts
|   |   |-- payments
|   |   |   |-- mpesa.test.ts
|   |   |   |-- mpesa.ts
|   |   |   |-- paypal.test.ts
|   |   |   `-- paypal.ts
|   |   |-- security
|   |   |   |-- magicBytes.test.ts
|   |   |   |-- magicBytes.ts
|   |   |   `-- rateLimit.ts
|   |   |-- seo
|   |   |   |-- metadata.ts
|   |   |   `-- structuredData.ts
|   |   |-- session.ts
|   |   |-- slug
|   |   |   |-- index.ts
|   |   |   `-- slug.test.ts
|   |   |-- supabase
|   |   |   |-- admin.ts
|   |   |   |-- client.ts
|   |   |   |-- cookies.ts
|   |   |   |-- server.ts
|   |   |   |-- static.ts
|   |   |   `-- utils.ts
|   |   `-- utils
|   |       |-- url.ts
|   |       `-- user.ts
|   |-- providers
|   |   `-- auth-provider.tsx
|   |-- proxy.ts
|   |-- schemas
|   |   |-- checkout.test.ts
|   |   |-- checkout.ts
|   |   |-- offers.test.ts
|   |   |-- offers.ts
|   |   |-- payment.test.ts
|   |   |-- payment.ts
|   |   `-- supazod.ts
|   `-- store
|       |-- bagContentsStore.ts
|       |-- bagStore.ts
|       |-- filterStore.ts
|       `-- toastStore.ts
|-- supabase
|   |-- config.toml
|   `-- migrations
|       |-- 20260707103435_01_extensions.sql
|       |-- 20260707103439_02_types.sql
|       |-- 20260707103442_03_global_functions.sql
|       |-- 20260707103445_04_tables.sql
|       |-- 20260707103448_05_policies.sql
|       |-- 20260707103452_06_triggers.sql
|       |-- 20260707103455_07_views.sql
|       |-- 20260707103459_08_rpcs.sql
|       |-- 20260720094500_fix_payment_recovery_badge_session_logs.sql
|       |-- 20260720120000_fix_seo_jsonld_graph_and_ratings.sql
|       |-- 20260720180000_resolve_asset_urls_in_db.sql
|       |-- 20260721001000_collection_route_and_facet_correctness.sql
|       |-- 20260721050000_normalize_storage_and_rename_offers_variant_id.sql
|       |-- 20260721080000_offer_acquisition_and_payment_model.sql
|       |-- 20260721090000_fix_preorder_stock_and_totals.sql
|       |-- 20260721150000_add_usd_pricing_to_orders.sql
|       |-- 20260722100000_bag_item_remove_and_siblings.sql
|       |-- 20260722110000_pdp_savings_and_nullable_payment_method.sql
|       |-- 20260722120000_fix_bag_add_conflict_and_checkout_availability.sql
|       |-- 20260723070000_payment_identity_and_guest_claims.sql
|       |-- 20260723070000_payment_identity_and_guest_claims.sql.test.ts
|       `-- 20260723073000_finalize_payment_identity_security.sql
|-- tests
|   |-- e2eUtils.ts
|   |-- globalSetup.ts
|   |-- setup.ts
|   `-- utils.tsx
|-- tsconfig.dev.json
|-- tsconfig.json
`-- types
    |-- banned
    |   |-- asset.ts
    |   |-- audit.ts
    |   |-- crm.ts
    |   |-- inventory.ts
    |   |-- pim.ts
    |   `-- sync.ts
    |-- supabase.ts
    `-- ui
        |-- admin.ts
        |-- auth.ts
        |-- email.ts
        |-- filters.ts
        |-- navigation.ts
        `-- store.ts

159 directories, 612 files
```
