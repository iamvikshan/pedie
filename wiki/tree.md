# Project Directory Tree

Below is the directory tree of tracked files in this repository:

```
.
├── bun.lock
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── public
│   └── images
│       ├── hero
│       │   ├── laptops.jpg
│       │   ├── smartphones.jpg
│       │   └── warranty.jpg
│       ├── listings
│       │   └── apple-iphone-15-1.jpg
│       └── pedie-logo.svg
├── src
│   ├── app
│   │   ├── (account)
│   │   │   └── account
│   │   │       ├── _components
│   │   │       │   ├── action-card.tsx
│   │   │       │   ├── actions-grid.tsx
│   │   │       │   ├── address.tsx
│   │   │       │   ├── back.tsx
│   │   │       │   ├── client.tsx
│   │   │       │   ├── dock.tsx
│   │   │       │   ├── hero-pattern.tsx
│   │   │       │   ├── hero-shell.tsx
│   │   │       │   ├── hero.tsx
│   │   │       │   ├── impact.tsx
│   │   │       │   ├── mobile-profile.tsx
│   │   │       │   ├── profile-stat-card.tsx
│   │   │       │   ├── recent-orders.tsx
│   │   │       │   ├── role-badge.tsx
│   │   │       │   └── spinner.tsx
│   │   │       ├── checkout
│   │   │       │   ├── _components
│   │   │       │   │   ├── checkout-steps.tsx
│   │   │       │   │   ├── mpesa-payment.tsx
│   │   │       │   │   ├── payment-selector.tsx
│   │   │       │   │   ├── paypal-payment.tsx
│   │   │       │   │   └── shipping-form.tsx
│   │   │       │   ├── confirmation
│   │   │       │   │   └── page.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── layout.tsx
│   │   │       ├── orders
│   │   │       │   ├── [id]
│   │   │       │   │   └── page.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── page.tsx
│   │   │       └── settings
│   │   │           ├── _components
│   │   │           │   └── profile-form.tsx
│   │   │           └── page.tsx
│   │   ├── (admin)
│   │   │   └── admin
│   │   │       ├── _components
│   │   │       │   ├── admin-page-layout.tsx
│   │   │       │   ├── admin-pagination.tsx
│   │   │       │   ├── admin-user-menu-dropdown.tsx
│   │   │       │   ├── admin-workspace-shell.tsx
│   │   │       │   ├── brand-form.tsx
│   │   │       │   ├── category-form.tsx
│   │   │       │   ├── command-palette.tsx
│   │   │       │   ├── data-table-pagination.tsx
│   │   │       │   ├── data-table.tsx
│   │   │       │   ├── glass-modal.tsx
│   │   │       │   ├── grid-bulk-action-dock.tsx
│   │   │       │   ├── grid-search-input.tsx
│   │   │       │   ├── kpi-cards.tsx
│   │   │       │   ├── listing-form.tsx
│   │   │       │   ├── pim-trigger.tsx
│   │   │       │   ├── product-form.tsx
│   │   │       │   ├── recent-orders.tsx
│   │   │       │   ├── revenue-chart.tsx
│   │   │       │   ├── sidebar.tsx
│   │   │       │   ├── table-utils.tsx
│   │   │       │   ├── telemetry-terminal.tsx
│   │   │       │   └── universal-importer.tsx
│   │   │       ├── brands
│   │   │       │   ├── brands-grid-client.tsx
│   │   │       │   ├── columns.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── categories
│   │   │       │   ├── client.tsx
│   │   │       │   ├── columns.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── color-dictionary
│   │   │       │   └── page.tsx
│   │   │       ├── customers
│   │   │       │   ├── _components
│   │   │       │   │   └── customer-role-switcher.tsx
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── customers-grid-client.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── delivery-zones
│   │   │       │   └── page.tsx
│   │   │       ├── import-metadata
│   │   │       │   └── page.tsx
│   │   │       ├── layout.tsx
│   │   │       ├── listings
│   │   │       │   ├── _components
│   │   │       │   │   ├── sourcing-importer.tsx
│   │   │       │   │   └── sourcing-trigger.tsx
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── listings-grid-client.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── logistics
│   │   │       │   └── page.tsx
│   │   │       ├── media
│   │   │       │   ├── _components
│   │   │       │   │   ├── asset-card.tsx
│   │   │       │   │   ├── media-view-controller.tsx
│   │   │       │   │   ├── reconciliation-dashboard.tsx
│   │   │       │   │   ├── rename-button.tsx
│   │   │       │   │   └── smart-uploader.tsx
│   │   │       │   ├── client.tsx
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── maintenance-columns.tsx
│   │   │       │   ├── media-grid-client.tsx
│   │   │       │   ├── new
│   │   │       │   │   └── page.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── new
│   │   │       │   ├── drafts
│   │   │       │   │   ├── client.tsx
│   │   │       │   │   └── page.tsx
│   │   │       │   ├── loaders
│   │   │       │   │   ├── create-brand-client.tsx
│   │   │       │   │   ├── create-brand-loader.tsx
│   │   │       │   │   ├── create-category-client.tsx
│   │   │       │   │   ├── create-category-loader.tsx
│   │   │       │   │   ├── create-listing-client.tsx
│   │   │       │   │   ├── create-listing-loader.tsx
│   │   │       │   │   ├── create-product-client.tsx
│   │   │       │   │   └── create-product-loader.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── newsletter
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── newsletter-grid-client.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── orders
│   │   │       │   ├── _components
│   │   │       │   │   ├── order-status-updater.tsx
│   │   │       │   │   └── tracking-form.tsx
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── orders-grid-client.tsx
│   │   │       │   └── page.tsx
│   │   │       ├── page.tsx
│   │   │       ├── products
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── page.tsx
│   │   │       │   └── products-grid-client.tsx
│   │   │       ├── promotions
│   │   │       │   └── page.tsx
│   │   │       ├── reviews
│   │   │       │   ├── columns.tsx
│   │   │       │   ├── page.tsx
│   │   │       │   └── reviews-grid-client.tsx
│   │   │       ├── suppliers
│   │   │       │   └── page.tsx
│   │   │       ├── sync
│   │   │       │   ├── _components
│   │   │       │   │   ├── sync-log.tsx
│   │   │       │   │   └── sync-status.tsx
│   │   │       │   └── page.tsx
│   │   │       └── transactions
│   │   │           └── page.tsx
│   │   ├── (auth)
│   │   │   └── auth
│   │   │       ├── _components
│   │   │       │   ├── auth-portal.tsx
│   │   │       │   ├── google-icon.tsx
│   │   │       │   ├── signin-form.tsx
│   │   │       │   └── signup-form.tsx
│   │   │       ├── callback
│   │   │       │   └── route.ts
│   │   │       └── page.tsx
│   │   ├── (store)
│   │   │   ├── _components
│   │   │   │   ├── active-filters.tsx
│   │   │   │   ├── bag-drawer.tsx
│   │   │   │   ├── bag-item.tsx
│   │   │   │   ├── bag-summary.tsx
│   │   │   │   ├── beta-warning.tsx
│   │   │   │   ├── breadcrumbs.tsx
│   │   │   │   ├── catalog-card.tsx
│   │   │   │   ├── catalog-carousel.tsx
│   │   │   │   ├── catalog-grid.tsx
│   │   │   │   ├── catalog-page-layout.tsx
│   │   │   │   ├── category-nav-server.tsx
│   │   │   │   ├── category-nav-skeleton.tsx
│   │   │   │   ├── category-nav.tsx
│   │   │   │   ├── category-scroller.tsx
│   │   │   │   ├── category-showcase-dynamic.tsx
│   │   │   │   ├── category-showcase.tsx
│   │   │   │   ├── condition-badge.tsx
│   │   │   │   ├── customer-favorites-server.tsx
│   │   │   │   ├── customer-favorites.tsx
│   │   │   │   ├── error-boundary.tsx
│   │   │   │   ├── filter-checkbox.tsx
│   │   │   │   ├── filter-section.tsx
│   │   │   │   ├── filter-sidebar.tsx
│   │   │   │   ├── footer-newsletter.tsx
│   │   │   │   ├── footer.tsx
│   │   │   │   ├── glass-popout.tsx
│   │   │   │   ├── grading-explainer.tsx
│   │   │   │   ├── header-actions.tsx
│   │   │   │   ├── header-scroll.tsx
│   │   │   │   ├── header.tsx
│   │   │   │   ├── hero-banner-skeleton.tsx
│   │   │   │   ├── hero-banner.tsx
│   │   │   │   ├── hot-deals-server.tsx
│   │   │   │   ├── hot-deals.tsx
│   │   │   │   ├── layout-scroller.tsx
│   │   │   │   ├── mega-menu.tsx
│   │   │   │   ├── mobile-drawer.tsx
│   │   │   │   ├── mobile-menu-controller.tsx
│   │   │   │   ├── mobile-menu-server.tsx
│   │   │   │   ├── pagination.tsx
│   │   │   │   ├── pedie-promise.tsx
│   │   │   │   ├── popular-categories-skeleton.tsx
│   │   │   │   ├── popular-categories.tsx
│   │   │   │   ├── price-display.tsx
│   │   │   │   ├── product-card-skeleton.tsx
│   │   │   │   ├── product-card.tsx
│   │   │   │   ├── product-carousel-skeleton.tsx
│   │   │   │   ├── product-page-skeleton.tsx
│   │   │   │   ├── promise-card.tsx
│   │   │   │   ├── radio.tsx
│   │   │   │   ├── range-slider.tsx
│   │   │   │   ├── search-bar.tsx
│   │   │   │   ├── section.tsx
│   │   │   │   ├── shop-grid-skeleton.tsx
│   │   │   │   ├── shop-hero.tsx
│   │   │   │   ├── shop-page-skeleton.tsx
│   │   │   │   ├── social-proof-skeleton.tsx
│   │   │   │   ├── social-proof.tsx
│   │   │   │   ├── sort-dropdown.tsx
│   │   │   │   ├── sustainability-section.tsx
│   │   │   │   ├── swatch.tsx
│   │   │   │   ├── tech-essentials-tabs.tsx
│   │   │   │   ├── toaster.tsx
│   │   │   │   ├── trust-badges.tsx
│   │   │   │   └── user-entry-link.tsx
│   │   │   ├── deals
│   │   │   │   └── page.tsx
│   │   │   ├── layout.tsx
│   │   │   ├── loading.tsx
│   │   │   ├── orders
│   │   │   │   └── [id]
│   │   │   │       └── page.tsx
│   │   │   ├── page.tsx
│   │   │   ├── privacy
│   │   │   │   └── page.tsx
│   │   │   ├── products
│   │   │   │   └── [slug]
│   │   │   │       ├── _components
│   │   │   │       │   ├── add-to-bag.tsx
│   │   │   │       │   ├── checkout-module.tsx
│   │   │   │       │   ├── condition-notes.tsx
│   │   │   │       │   ├── customer-reviews.tsx
│   │   │   │       │   ├── image-gallery.tsx
│   │   │   │       │   ├── includes-list.tsx
│   │   │   │       │   ├── product-deep-dive.tsx
│   │   │   │       │   ├── product-detail-client.tsx
│   │   │   │       │   ├── product-page-layout.tsx
│   │   │   │       │   ├── referral-cta.tsx
│   │   │   │       │   ├── similar-listings.tsx
│   │   │   │       │   └── variant-selector.tsx
│   │   │   │       ├── loading.tsx
│   │   │   │       └── page.tsx
│   │   │   ├── quality
│   │   │   │   └── page.tsx
│   │   │   ├── repairs
│   │   │   │   └── page.tsx
│   │   │   ├── search
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── shop
│   │   │   │   ├── [slug]
│   │   │   │   │   ├── loading.tsx
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   └── trade-in
│   │   │       └── page.tsx
│   │   ├── _components
│   │   │   └── bag-hydration.tsx
│   │   ├── api
│   │   │   ├── admin
│   │   │   │   ├── brands
│   │   │   │   │   ├── [id]
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── categories
│   │   │   │   │   ├── [id]
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── customers
│   │   │   │   │   ├── [id]
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── listings
│   │   │   │   │   ├── [id]
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── preview
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── newsletter
│   │   │   │   │   └── route.ts
│   │   │   │   ├── orders
│   │   │   │   │   ├── [id]
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── products
│   │   │   │   │   ├── [id]
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── reviews
│   │   │   │   │   └── route.ts
│   │   │   │   ├── sync
│   │   │   │   │   └── route.ts
│   │   │   │   └── upload
│   │   │   │       └── route.ts
│   │   │   ├── email
│   │   │   │   └── send
│   │   │   │       └── route.ts
│   │   │   ├── newsletter
│   │   │   │   └── route.ts
│   │   │   ├── orders
│   │   │   │   ├── [id]
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── payments
│   │   │   │   ├── mpesa
│   │   │   │   │   ├── callback
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── status
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── stkpush
│   │   │   │   │       └── route.ts
│   │   │   │   └── paypal
│   │   │   │       ├── capture
│   │   │   │       │   └── route.ts
│   │   │   │       ├── create
│   │   │   │       │   └── route.ts
│   │   │   │       └── status
│   │   │   │           └── route.ts
│   │   │   ├── revalidate
│   │   │   │   └── route.ts
│   │   │   ├── search
│   │   │   │   └── suggestions
│   │   │   │       └── route.ts
│   │   │   └── sync
│   │   │       ├── export
│   │   │       │   └── route.ts
│   │   │       └── route.ts
│   │   ├── globals.css
│   │   ├── icon.tsx
│   │   ├── layout.tsx
│   │   ├── opengraph-image.tsx
│   │   ├── robots.ts
│   │   ├── sitemap.ts
│   │   └── twitter-image.tsx
│   ├── components
│   │   ├── auth
│   │   │   └── auth-provider.tsx
│   │   ├── orders
│   │   │   ├── order-items.tsx
│   │   │   └── status-timeline.tsx
│   │   └── ui
│   │       ├── alert.tsx
│   │       ├── badge.tsx
│   │       ├── button.tsx
│   │       ├── card-shell.tsx
│   │       ├── empty-state.tsx
│   │       ├── glass-dock.tsx
│   │       ├── glass-drawer.tsx
│   │       ├── identicon.tsx
│   │       ├── inputs
│   │       │   ├── checkbox.tsx
│   │       │   ├── dropdown.tsx
│   │       │   ├── field.tsx
│   │       │   └── textarea.tsx
│   │       ├── list-tile.tsx
│   │       ├── logo.tsx
│   │       ├── overlay.tsx
│   │       ├── slider.tsx
│   │       ├── step-indicator.tsx
│   │       ├── theme-toggle.tsx
│   │       └── user-anchor.tsx
│   ├── config.ts
│   ├── emails
│   │   ├── DeliveryConfirmationEmail.tsx
│   │   ├── OrderCancelledEmail.tsx
│   │   ├── OrderConfirmationEmail.tsx
│   │   ├── PaymentConfirmationEmail.tsx
│   │   ├── RefundConfirmationEmail.tsx
│   │   ├── ShippingUpdateEmail.tsx
│   │   └── WelcomeEmail.tsx
│   ├── hooks
│   │   ├── useAdminOverlay.ts
│   │   ├── useClickOutside.ts
│   │   ├── useDismiss.ts
│   │   ├── useGridSearch.ts
│   │   ├── useGridSelection.ts
│   │   ├── useNewsletter.ts
│   │   └── useScrollDirection.ts
│   ├── lib
│   │   ├── actions
│   │   │   ├── listings.ts
│   │   │   ├── media.ts
│   │   │   ├── pim
│   │   │   │   ├── index.ts
│   │   │   │   ├── mediaProcessor.ts
│   │   │   │   └── schemas.ts
│   │   │   ├── reconciliation.ts
│   │   │   └── sourcing.ts
│   │   ├── api
│   │   │   └── handler.ts
│   │   ├── auth
│   │   │   ├── admin.ts
│   │   │   ├── adminActionGuard.ts
│   │   │   ├── adminGuard.ts
│   │   │   ├── index.ts
│   │   │   └── roles.ts
│   │   ├── bag
│   │   │   └── store.ts
│   │   ├── data
│   │   │   ├── admin
│   │   │   │   ├── customers.ts
│   │   │   │   ├── dashboard.ts
│   │   │   │   ├── index.ts
│   │   │   │   ├── inventory.ts
│   │   │   │   ├── orders.ts
│   │   │   │   ├── sourcing
│   │   │   │   │   ├── backmarket.ts
│   │   │   │   │   ├── firecrawl.ts
│   │   │   │   │   ├── index.ts
│   │   │   │   │   ├── jiji.ts
│   │   │   │   │   ├── mpb.ts
│   │   │   │   │   ├── reebelo.ts
│   │   │   │   │   └── swappa.ts
│   │   │   │   └── system.ts
│   │   │   ├── audit.ts
│   │   │   ├── brands.ts
│   │   │   ├── categories.ts
│   │   │   ├── hero.json
│   │   │   ├── listings.ts
│   │   │   ├── orders.ts
│   │   │   ├── products.ts
│   │   │   ├── promises.ts
│   │   │   ├── reviews.ts
│   │   │   └── search.ts
│   │   ├── email
│   │   │   ├── client.ts
│   │   │   └── send.ts
│   │   ├── format
│   │   │   ├── date.ts
│   │   │   └── filters.ts
│   │   ├── motion.ts
│   │   ├── payments
│   │   │   ├── mpesa.ts
│   │   │   └── paypal.ts
│   │   ├── pricing.ts
│   │   ├── products
│   │   │   └── index.ts
│   │   ├── security
│   │   │   ├── magicBytes.ts
│   │   │   └── rateLimit.ts
│   │   ├── seo
│   │   │   └── structuredData.ts
│   │   ├── sheets
│   │   │   ├── brands.ts
│   │   │   ├── categories.ts
│   │   │   ├── client.ts
│   │   │   ├── index.ts
│   │   │   ├── parser.ts
│   │   │   ├── products.ts
│   │   │   ├── promotions.ts
│   │   │   └── sync.ts
│   │   ├── slug
│   │   │   └── index.ts
│   │   ├── supabase
│   │   │   ├── admin.ts
│   │   │   ├── client.ts
│   │   │   ├── cookies.ts
│   │   │   ├── server.ts
│   │   │   └── utils.ts
│   │   └── utils
│   │       ├── asset.ts
│   │       ├── export.ts
│   │       ├── r2Edge.ts
│   │       ├── url.ts
│   │       └── user.ts
│   ├── proxy.ts
│   └── store
│       ├── filterStore.ts
│       ├── sourcingStore.ts
│       └── toastStore.ts
├── supabase
├── tsconfig.json
└── types
    ├── crm.ts
    ├── inventory.ts
    ├── sourcing.ts
    ├── supabase.ts
    ├── supazod.ts
    └── ui
        ├── admin.ts
        ├── auth.ts
        ├── checkout.ts
        ├── components.ts
        ├── email.ts
        ├── filters.ts
        ├── navigation.ts
        └── store.ts

134 directories, 384 files
```
