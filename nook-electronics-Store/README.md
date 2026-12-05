# Nook Electronics

A mobile-first electronics and appliances storefront for Kenyan shoppers: browse a catalogue, view product details, build a cart, check out and track orders. It is a working front-end prototype built with plain HTML, CSS and JavaScript, with no build step and no framework.

**Live demo:** https://wilsongitonga600-dev.github.io/NOOK-BRAND/nook-electronics-Store/

Part of the [NOOK-BRAND](../) collection.

---

## Features

- **Catalogue** with category filter, live search, sorting (newest, price low/high, rating) and "load more" pagination
- **Product pages** with breadcrumbs, price and discount, stock status, quantity stepper and related products
- **Cart** that persists between visits, with quantities limited to real stock
- **Checkout** with a delivery form and order summary (payment is not charged yet)
- **Order history** and a local **account** page, saved on the device
- **Dark and light themes**, dark by default, remembered between visits
- **Responsive** from about 360px phones up to desktop, with a drawer menu on small screens
- **Accessible basics**: keyboard focus states, labelled controls and reduced-motion support

## Tech

| Layer | Choice |
| --- | --- |
| Front end | HTML, CSS and vanilla JavaScript |
| Data (today) | SQLite, exported to a static `js/data.js` |
| Hosting | GitHub Pages (static) |
| Fonts | Space Grotesk, Inter, IBM Plex Mono (Google Fonts) |

## Getting started

No install is needed. Clone the repository and open the store in a browser:

```bash
git clone https://github.com/wilsongitonga600-dev/NOOK-BRAND.git
cd NOOK-BRAND/nook-electronics-Store
```

Open `index.html` directly (it works from `file://`), or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

### Changing the products

The site reads `js/data.js`, which is generated from a SQLite database. You only need the `sqlite3` command-line tool.

```bash
cd database

# build and seed the database (first time, or to reset it)
sqlite3 nook.db < schema.sql
sqlite3 nook.db < seed.sql

# edit data with plain SQL, for example:
sqlite3 nook.db "UPDATE products SET stock = 0 WHERE name LIKE '%iPhone%';"

# regenerate js/data.js, then refresh the page
bash export.sh
```

To publish changes, commit the regenerated `js/data.js` and push. The database file itself stays local.

## Project structure

```
index.html            Home: hero, categories, featured and recent products
products.html         Catalogue with filters, search, sort and pagination
product.html          Product detail (reads ?id= from the URL)
cart.html             Cart
checkout.html         Delivery details and order summary
orders.html           Order history
account.html          Local profile and data reset

css/main.css          Design tokens, base styles, header, footer, logo
css/components.css    Buttons, hero, cards, forms, catalogue and cart layouts
css/animations.css    Transitions and keyframes (respects reduced motion)

js/common.js          Shared helpers: product cards, cart, orders, theme
js/app.js             Home page rendering
js/products.js        Catalogue filtering, sorting and pagination
js/product.js         Product detail page
js/cart.js            Cart page
js/checkout.js        Checkout and order creation
js/orders.js          Order history
js/account.js         Account page
js/data.js            Generated product and category data (do not edit by hand)

database/schema.sql   categories and products tables
database/seed.sql     Sample products and categories
database/export.sh    Exports the database to js/data.js

docs/                 Development notes
```

## Design

- **Palette:** warm matte black and charcoal, off-white text and a single muted terracotta accent. There are no glows or neon colours.
- **Typography:** Space Grotesk for headings, Inter for body text and IBM Plex Mono for prices and SKUs.
- **Logo:** an inline SVG cart with a wordmark, themed with CSS variables (`--nook-logo-ink`, `--nook-logo-accent`) and a transparent background.
- **Product frames:** each product image sits in a dark device-style frame.

## Current limitations

This is a prototype. Be aware that:

- The cart, orders and account are saved in the browser's `localStorage`, per device and not per customer.
- There is no login and no payment. Checkout records an order locally and does not charge anyone.
- The delivery fee is a flat placeholder.
- Product photos are linked from Unsplash and the sample products are demonstration data.
- The wishlist heart is visual only.

## Roadmap

- [ ] Move data to a hosted Postgres database (Supabase) and load products live
- [ ] Customer accounts and sign-in
- [ ] M-Pesa payments (STK push) and order status updates
- [ ] Delivery fees by county and town
- [ ] Bulk product import from JSON or CSV into the database
- [ ] SKU and brand fields, multiple product images and source tracking

## Credits

Product photos from [Unsplash](https://unsplash.com). Fonts from [Google Fonts](https://fonts.google.com).
