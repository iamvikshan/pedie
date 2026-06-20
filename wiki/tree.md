# Project Directory Tree

Below is the directory tree of tracked files in this repository:

```
.
|-- .agents
|   |-- agents
|   |   |-- atlas
|   |   |   `-- agent.json
|   |   |-- aurora
|   |   |   `-- agent.json
|   |   |-- ekko
|   |   |   `-- agent.json
|   |   |-- forge
|   |   |   `-- agent.json
|   |   |-- killua
|   |   |   `-- agent.json
|   |   |-- metis
|   |   |   `-- agent.json
|   |   |-- nova
|   |   |   `-- agent.json
|   |   |-- oracle
|   |   |   `-- agent.json
|   |   |-- prometheus
|   |   |   `-- agent.json
|   |   `-- sentry
|   |       `-- agent.json
|   |-- atlas.json
|   |-- hooks
|   |   |-- comment-checker.mjs
|   |   |-- pre-invocation.sh
|   |   |-- pre-tool-use.sh
|   |   `-- session-stop.sh
|   |-- hooks.json
|   |-- plugin.json
|   `-- skills
|       |-- code-review
|       |   `-- SKILL.md
|       `-- impeccable
|           |-- SKILL.md
|           |-- reference
|           |   |-- adapt.md
|           |   |-- animate.md
|           |   |-- audit.md
|           |   |-- bolder.md
|           |   |-- brand.md
|           |   |-- clarify.md
|           |   |-- codex.md
|           |   |-- cognitive-load.md
|           |   |-- color-and-contrast.md
|           |   |-- colorize.md
|           |   |-- craft.md
|           |   |-- critique.md
|           |   |-- delight.md
|           |   |-- distill.md
|           |   |-- document.md
|           |   |-- extract.md
|           |   |-- harden.md
|           |   |-- heuristics-scoring.md
|           |   |-- interaction-design.md
|           |   |-- layout.md
|           |   |-- live.md
|           |   |-- motion-design.md
|           |   |-- onboard.md
|           |   |-- optimize.md
|           |   |-- overdrive.md
|           |   |-- personas.md
|           |   |-- polish.md
|           |   |-- product.md
|           |   |-- quieter.md
|           |   |-- responsive-design.md
|           |   |-- shape.md
|           |   |-- spatial-design.md
|           |   |-- teach.md
|           |   |-- typeset.md
|           |   |-- typography.md
|           |   `-- ux-writing.md
|           `-- scripts
|               |-- command-metadata.json
|               |-- design-parser.mjs
|               |-- detect-csp.mjs
|               |-- impeccable-paths.mjs
|               |-- is-generated.mjs
|               `-- load-context.mjs
|-- .devcontainer
|   |-- Dockerfile
|   `-- devcontainer.json
|-- .env.development
|-- .github
|   |-- business-plan.md
|   |-- renovate.json
|   |-- sync-config.yml
|   `-- workflows
|       |-- devcontainer.yml
|       |-- release.yml
|       |-- sheets.yml
|       `-- sync.yml
|-- .gitignore
|-- .husky
|   |-- pre-commit
|   `-- pre-push
|-- .lintstagedrc.json
|-- .oxfmtrc.json
|-- .oxlintrc.json
|-- .vscode
|   `-- settings.json
|-- AGENTS.md
|-- CHANGELOG.md
|-- README.md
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
|-- postcss.config.mjs
|-- public
|   `-- images
|       |-- hero
|       |   |-- laptops.jpg
|       |   |-- smartphones.jpg
|       |   `-- warranty.jpg
|       |-- listings
|       |   `-- apple-iphone-15-1.jpg
|       `-- pedie-logo.svg
|-- release.config.mjs
|-- scripts
|   |-- deploy.sh
|   |-- seed_test_order.ts
|   |-- sheets.ts
|   |-- supabase.sh
|   `-- testing.d.ts
|-- src
|   |-- app
|   |   |-- (account)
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
|   |   |       |-- checkout
|   |   |       |   |-- _components
|   |   |       |   |   |-- checkout-steps.tsx
|   |   |       |   |   |-- mpesa-payment.tsx
|   |   |       |   |   |-- payment-selector.tsx
|   |   |       |   |   |-- paypal-payment.tsx
|   |   |       |   |   `-- shipping-form.tsx
|   |   |       |   |-- confirmation
|   |   |       |   |   `-- page.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- layout.tsx
|   |   |       |-- orders
|   |   |       |   |-- [id]
|   |   |       |   |   `-- page.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- page.tsx
|   |   |       `-- settings
|   |   |           |-- _components
|   |   |           |   `-- profile-form.tsx
|   |   |           `-- page.tsx
|   |   |-- (admin)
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
|   |   |       |-- brands
|   |   |       |   |-- brands-grid-client.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- categories
|   |   |       |   |-- client.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- color-dictionary
|   |   |       |   `-- page.tsx
|   |   |       |-- customers
|   |   |       |   |-- _components
|   |   |       |   |   `-- customer-role-switcher.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- customers-grid-client.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- delivery-zones
|   |   |       |   `-- page.tsx
|   |   |       |-- import-metadata
|   |   |       |   `-- page.tsx
|   |   |       |-- layout.tsx
|   |   |       |-- listings
|   |   |       |   |-- _components
|   |   |       |   |   |-- sourcing-importer.tsx
|   |   |       |   |   `-- sourcing-trigger.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- listings-grid-client.tsx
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
|   |   |       |   `-- page.tsx
|   |   |       |-- orders
|   |   |       |   |-- _components
|   |   |       |   |   |-- order-status-updater.tsx
|   |   |       |   |   `-- tracking-form.tsx
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- orders-grid-client.tsx
|   |   |       |   `-- page.tsx
|   |   |       |-- page.tsx
|   |   |       |-- products
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- page.tsx
|   |   |       |   `-- products-grid-client.tsx
|   |   |       |-- promotions
|   |   |       |   `-- page.tsx
|   |   |       |-- reviews
|   |   |       |   |-- columns.tsx
|   |   |       |   |-- page.tsx
|   |   |       |   `-- reviews-grid-client.tsx
|   |   |       |-- suppliers
|   |   |       |   `-- page.tsx
|   |   |       |-- sync
|   |   |       |   |-- _components
|   |   |       |   |   |-- sync-log.tsx
|   |   |       |   |   `-- sync-status.tsx
|   |   |       |   `-- page.tsx
|   |   |       `-- transactions
|   |   |           `-- page.tsx
|   |   |-- (auth)
|   |   |   `-- auth
|   |   |       |-- _components
|   |   |       |   |-- auth-portal.tsx
|   |   |       |   |-- google-icon.tsx
|   |   |       |   |-- signin-form.tsx
|   |   |       |   `-- signup-form.tsx
|   |   |       |-- callback
|   |   |       |   `-- route.ts
|   |   |       `-- page.tsx
|   |   |-- (store)
|   |   |   |-- _components
|   |   |   |   |-- active-filters.tsx
|   |   |   |   |-- bag-drawer.tsx
|   |   |   |   |-- bag-item.tsx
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
|   |   |   |   |-- category-showcase-dynamic.tsx
|   |   |   |   |-- category-showcase.tsx
|   |   |   |   |-- condition-badge.tsx
|   |   |   |   |-- customer-favorites-server.tsx
|   |   |   |   |-- customer-favorites.tsx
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
|   |   |   |   |-- hot-deals-server.tsx
|   |   |   |   |-- hot-deals.tsx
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
|   |   |   |   |-- promise-card.tsx
|   |   |   |   |-- radio.tsx
|   |   |   |   |-- range-slider.tsx
|   |   |   |   |-- search-bar.tsx
|   |   |   |   |-- section.tsx
|   |   |   |   |-- shop-grid-skeleton.tsx
|   |   |   |   |-- shop-hero.tsx
|   |   |   |   |-- shop-page-skeleton.tsx
|   |   |   |   |-- social-proof-skeleton.tsx
|   |   |   |   |-- social-proof.tsx
|   |   |   |   |-- sort-dropdown.tsx
|   |   |   |   |-- sustainability-section.tsx
|   |   |   |   |-- swatch.tsx
|   |   |   |   |-- tech-essentials-tabs.tsx
|   |   |   |   |-- toaster.tsx
|   |   |   |   |-- trust-badges.tsx
|   |   |   |   `-- user-entry-link.tsx
|   |   |   |-- deals
|   |   |   |   `-- page.tsx
|   |   |   |-- layout.tsx
|   |   |   |-- loading.tsx
|   |   |   |-- orders
|   |   |   |   `-- [id]
|   |   |   |       `-- page.tsx
|   |   |   |-- page.tsx
|   |   |   |-- privacy
|   |   |   |   `-- page.tsx
|   |   |   |-- products
|   |   |   |   `-- [slug]
|   |   |   |       |-- _components
|   |   |   |       |   |-- add-to-bag.tsx
|   |   |   |       |   |-- checkout-module.tsx
|   |   |   |       |   |-- condition-notes.tsx
|   |   |   |       |   |-- customer-reviews.tsx
|   |   |   |       |   |-- image-gallery.tsx
|   |   |   |       |   |-- includes-list.tsx
|   |   |   |       |   |-- product-deep-dive.tsx
|   |   |   |       |   |-- product-detail-client.tsx
|   |   |   |       |   |-- product-page-layout.tsx
|   |   |   |       |   |-- referral-cta.tsx
|   |   |   |       |   |-- similar-listings.tsx
|   |   |   |       |   `-- variant-selector.tsx
|   |   |   |       |-- loading.tsx
|   |   |   |       `-- page.tsx
|   |   |   |-- quality
|   |   |   |   `-- page.tsx
|   |   |   |-- repairs
|   |   |   |   `-- page.tsx
|   |   |   |-- search
|   |   |   |   |-- loading.tsx
|   |   |   |   `-- page.tsx
|   |   |   |-- shop
|   |   |   |   |-- [slug]
|   |   |   |   |   |-- loading.tsx
|   |   |   |   |   `-- page.tsx
|   |   |   |   |-- loading.tsx
|   |   |   |   `-- page.tsx
|   |   |   `-- trade-in
|   |   |       `-- page.tsx
|   |   |-- _components
|   |   |   `-- bag-hydration.tsx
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
|   |   |   |   |-- sync
|   |   |   |   |   `-- route.ts
|   |   |   |   `-- upload
|   |   |   |       `-- route.ts
|   |   |   |-- email
|   |   |   |   `-- send
|   |   |   |       `-- route.ts
|   |   |   |-- newsletter
|   |   |   |   `-- route.ts
|   |   |   |-- orders
|   |   |   |   |-- [id]
|   |   |   |   |   `-- route.ts
|   |   |   |   `-- route.ts
|   |   |   |-- payments
|   |   |   |   |-- mpesa
|   |   |   |   |   |-- callback
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   |-- status
|   |   |   |   |   |   `-- route.ts
|   |   |   |   |   `-- stkpush
|   |   |   |   |       `-- route.ts
|   |   |   |   `-- paypal
|   |   |   |       |-- capture
|   |   |   |       |   `-- route.ts
|   |   |   |       |-- create
|   |   |   |       |   `-- route.ts
|   |   |   |       `-- status
|   |   |   |           `-- route.ts
|   |   |   |-- revalidate
|   |   |   |   `-- route.ts
|   |   |   |-- search
|   |   |   |   `-- suggestions
|   |   |   |       `-- route.ts
|   |   |   `-- sync
|   |   |       |-- export
|   |   |       |   `-- route.ts
|   |   |       `-- route.ts
|   |   |-- globals.css
|   |   |-- icon.tsx
|   |   |-- layout.tsx
|   |   |-- opengraph-image.tsx
|   |   |-- robots.ts
|   |   |-- sitemap.ts
|   |   `-- twitter-image.tsx
|   |-- components
|   |   |-- auth
|   |   |   `-- auth-provider.tsx
|   |   |-- orders
|   |   |   |-- order-items.tsx
|   |   |   `-- status-timeline.tsx
|   |   `-- ui
|   |       |-- alert.tsx
|   |       |-- badge.tsx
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
|   |       |-- theme-toggle.tsx
|   |       `-- user-anchor.tsx
|   |-- config.ts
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
|   |   |-- useNewsletter.ts
|   |   `-- useScrollDirection.ts
|   |-- lib
|   |   |-- actions
|   |   |   |-- listings.ts
|   |   |   |-- media.ts
|   |   |   |-- pim
|   |   |   |   |-- index.ts
|   |   |   |   |-- mediaProcessor.ts
|   |   |   |   `-- schemas.ts
|   |   |   |-- reconciliation.ts
|   |   |   `-- sourcing.ts
|   |   |-- api
|   |   |   `-- handler.ts
|   |   |-- auth
|   |   |   |-- admin.ts
|   |   |   |-- adminActionGuard.ts
|   |   |   |-- adminGuard.ts
|   |   |   |-- index.ts
|   |   |   `-- roles.ts
|   |   |-- bag
|   |   |   `-- store.ts
|   |   |-- data
|   |   |   |-- admin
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
|   |   |   |-- audit.ts
|   |   |   |-- brands.ts
|   |   |   |-- categories.ts
|   |   |   |-- hero.json
|   |   |   |-- listings.ts
|   |   |   |-- orders.ts
|   |   |   |-- products.ts
|   |   |   |-- promises.ts
|   |   |   |-- reviews.ts
|   |   |   `-- search.ts
|   |   |-- email
|   |   |   |-- client.ts
|   |   |   `-- send.ts
|   |   |-- format
|   |   |   |-- date.ts
|   |   |   `-- filters.ts
|   |   |-- motion.ts
|   |   |-- payments
|   |   |   |-- mpesa.ts
|   |   |   `-- paypal.ts
|   |   |-- pricing.ts
|   |   |-- products
|   |   |   `-- index.ts
|   |   |-- security
|   |   |   |-- magicBytes.ts
|   |   |   `-- rateLimit.ts
|   |   |-- seo
|   |   |   `-- structuredData.ts
|   |   |-- sheets
|   |   |   |-- brands.ts
|   |   |   |-- categories.ts
|   |   |   |-- client.ts
|   |   |   |-- index.ts
|   |   |   |-- parser.ts
|   |   |   |-- products.ts
|   |   |   |-- promotions.ts
|   |   |   `-- sync.ts
|   |   |-- slug
|   |   |   `-- index.ts
|   |   |-- supabase
|   |   |   |-- admin.ts
|   |   |   |-- client.ts
|   |   |   |-- cookies.ts
|   |   |   |-- server.ts
|   |   |   `-- utils.ts
|   |   `-- utils
|   |       |-- asset.ts
|   |       |-- export.ts
|   |       |-- r2Edge.ts
|   |       |-- url.ts
|   |       `-- user.ts
|   |-- proxy.ts
|   `-- store
|       |-- filterStore.ts
|       |-- sourcingStore.ts
|       `-- toastStore.ts
|-- supabase
|   |-- config.toml
|   `-- migrations
|       |-- 20260531061005_remote_schema.sql
|       |-- 20260601000000_remove_google_avatar.sql
|       |-- 20260602000000_seed_taxonomy_update.sql
|       |-- 20260602215200_unified_search_rpc.sql
|       |-- 20260603012000_append_listing_image_rpc.sql
|       |-- 20260603081810_update_search_rpc_pagination.sql
|       |-- 20260603083509_harden_search_rpc_null_filtering.sql
|       |-- 20260603112556_rename_listing_image_rpc.sql
|       |-- 20260603114354_get_active_media_paths_rpc.sql
|       |-- 20260603122321_decouple_entity_image_rpc.sql
|       |-- 20260603125144_global_media_architecture.sql
|       |-- 20260603141310_revoke_authenticated_media_rpcs.sql
|       |-- 20260603173000_harden_media_search_null_coalesce.sql
|       |-- 20260603225325_drop_wishlist_table.sql
|       |-- 20260604124649_add_profiles_customization_and_email.sql
|       |-- 20260605132910_fat_db_checkout_and_snapshots.sql
|       |-- 20260605135617_patch_lifetime_impact_condition.sql
|       |-- 20260605164220_update_process_checkout_inventory.sql
|       |-- 20260605171516_refactor_checkout_temp_table.sql
|       |-- 20260605204523_harden_checkout_transaction_locking_and_security.sql
|       |-- 20260608173651_admin_grid_views.sql
|       |-- 20260616062800_add_images_to_vw_admin_listings_grid.sql
|       |-- 20260616135932_listings_engine_overhaul.sql
|       |-- 20260617083400_fix_financial_rounding_bounds.sql
|       `-- 20260617101500_harden_admin_views_security.sql
|-- tests
|   |-- api
|   |   |-- newsletter.test.ts
|   |   |-- revalidate.test.ts
|   |   |-- search-suggestions.test.ts
|   |   `-- sync.test.ts
|   |-- app
|   |   |-- (store)
|   |   |   |-- deals
|   |   |   |   `-- page.test.tsx
|   |   |   |-- repairs
|   |   |   |   `-- page.test.ts
|   |   |   `-- trade-in
|   |   |       `-- page.test.ts
|   |   |-- account
|   |   |   `-- account-pages.test.tsx
|   |   |-- admin
|   |   |   |-- categories.test.tsx
|   |   |   |-- customers.test.tsx
|   |   |   |-- dashboard.test.tsx
|   |   |   |-- layout.test.tsx
|   |   |   |-- listings.test.tsx
|   |   |   |-- newsletter.test.tsx
|   |   |   |-- orders.test.tsx
|   |   |   |-- products.test.tsx
|   |   |   |-- reviews.test.tsx
|   |   |   `-- sync.test.tsx
|   |   |-- api
|   |   |   |-- admin
|   |   |   |   |-- categories.test.ts
|   |   |   |   |-- customers.test.ts
|   |   |   |   |-- listings.test.ts
|   |   |   |   |-- orders.test.ts
|   |   |   |   |-- products.test.ts
|   |   |   |   |-- reviews.test.ts
|   |   |   |   |-- sync.test.ts
|   |   |   |   |-- upload.test.ts
|   |   |   |   `-- validation.test.ts
|   |   |   |-- email-send.test.ts
|   |   |   |-- orders-auth.test.ts
|   |   |   |-- orders-id-auth.test.ts
|   |   |   |-- orders-route.test.ts
|   |   |   |-- paypal-capture.test.ts
|   |   |   `-- paypal-create.test.ts
|   |   |-- checkout
|   |   |   `-- checkout-auth.test.tsx
|   |   |-- globals.test.ts
|   |   |-- homepage.test.tsx
|   |   |-- privacy
|   |   |   `-- page.test.tsx
|   |   |-- products
|   |   |   |-- page.test.tsx
|   |   |   `-- product-detail-loading.test.tsx
|   |   |-- proxy.test.ts
|   |   |-- search
|   |   |   `-- page.test.tsx
|   |   `-- store
|   |       |-- collections-page.test.ts
|   |       `-- shop-page.test.ts
|   |-- bunfig.toml
|   |-- components
|   |   |-- auth
|   |   |   |-- signin-form.test.tsx
|   |   |   `-- signup-form.test.tsx
|   |   |-- catalog
|   |   |   |-- catalog-card.test.tsx
|   |   |   |-- catalog-family-card.test.tsx
|   |   |   |-- catalog-grid.test.tsx
|   |   |   |-- filter-sidebar.test.tsx
|   |   |   `-- pagination.test.tsx
|   |   |-- checkout
|   |   |   `-- shipping-form.test.tsx
|   |   |-- home
|   |   |   `-- category-showcase.test.tsx
|   |   |-- layout
|   |   |   |-- category-nav.test.tsx
|   |   |   |-- mega-menu.test.tsx
|   |   |   |-- mobile-drawer.test.tsx
|   |   |   |-- mobile-menu-controller.test.tsx
|   |   |   `-- search-bar.test.tsx
|   |   |-- ui
|   |   |   |-- condition-badge.test.tsx
|   |   |   |-- error-boundary.test.tsx
|   |   |   `-- theme-toggle.test.tsx
|   |   `-- ui.test.tsx
|   |-- config.test.ts
|   |-- data
|   |   |-- brands.test.ts
|   |   |-- categories.test.ts
|   |   `-- hero-json.test.ts
|   |-- designSystem.test.ts
|   |-- hooks
|   |   |-- useClickOutside.test.ts
|   |   |-- useDismiss.test.ts
|   |   `-- useScrollDirection.test.ts
|   |-- lib
|   |   |-- actions
|   |   |   `-- fetchMoreListingsAction.test.ts
|   |   |-- api
|   |   |   `-- handler.test.ts
|   |   |-- auth
|   |   |   |-- admin.test.ts
|   |   |   |-- adminGuard.test.ts
|   |   |   `-- helpers.test.ts
|   |   |-- bag
|   |   |   `-- store.test.ts
|   |   |-- data
|   |   |   |-- admin.test.ts
|   |   |   |-- audit.test.ts
|   |   |   |-- categories.test.ts
|   |   |   |-- families.test.ts
|   |   |   |-- listings.test.ts
|   |   |   |-- orders.test.ts
|   |   |   |-- products-families.test.ts
|   |   |   |-- products.test.ts
|   |   |   |-- reviews.test.ts
|   |   |   `-- search.test.ts
|   |   |-- format
|   |   |   `-- filters.test.ts
|   |   |-- motion.test.ts
|   |   |-- payments
|   |   |   |-- mpesa.test.ts
|   |   |   `-- paypal.test.ts
|   |   |-- pricing.test.ts
|   |   |-- security
|   |   |   |-- magicBytes.test.ts
|   |   |   |-- rateLimit.test.ts
|   |   |   `-- rls-role-protection.test.ts
|   |   |-- sheets
|   |   |   |-- parser.test.ts
|   |   |   `-- sync.test.ts
|   |   |-- slug.test.ts
|   |   `-- supabase
|   |       `-- client.test.ts
|   |-- seo
|   |   |-- metadata.test.ts
|   |   |-- sitemap.test.ts
|   |   `-- structuredData.test.ts
|   |-- setup.ts
|   `-- utils.tsx
|-- tsconfig.json
|-- types
|   |-- crm.ts
|   |-- inventory.ts
|   |-- sourcing.ts
|   |-- supabase.ts
|   |-- supazod.ts
|   `-- ui
|       |-- admin.ts
|       |-- auth.ts
|       |-- checkout.ts
|       |-- components.ts
|       |-- email.ts
|       |-- filters.ts
|       |-- navigation.ts
|       `-- store.ts
|-- vercel.json
`-- wiki
    |-- architecture.md
    |-- catalog.md
    |-- database.md
    |-- design.md
    |-- index.md
    |-- log.md
    |-- logistics.md
    |-- roadmap.md
    `-- tree.md

203 directories, 695 files
```
