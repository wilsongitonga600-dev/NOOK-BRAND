
#manual

python3 organise.py            # dry run: only prints what would move
python3 organise.py --apply    # actually moves files
python3 organise.py --undo     # reverts the last run

# Nook Electronics Database (SQLite and PostgreSQL)

The product database for the Nook Electronics store. The same tables come in two versions, so you can work with either command-line tool:

| File | Use it with | Good for |
| --- | --- | --- |
| `schema_sqlite.sql` | `sqlite3` | Local work on a phone or laptop, no server |
| `schema_postgres.sql` | `psql` | A real Postgres database, including Supabase |

Both files create the same four tables, are safe to run twice, and reject bad data (see [Safety rules](#safety-rules)).

> **Not included yet:** the tool that turns scraped JSON into SQL. Until it exists, add products with the SQL examples below. Also, the store's `database/export.sh` was written for the older, simpler schema and does not read these tables yet.

---

## Tables

| Table | Holds | Key columns |
| --- | --- | --- |
| `categories` | Product categories | `slug` (unique, used in URLs), `name`, `icon`, optional `parent_id`, `sort_order` |
| `products` | One row per product | `sku` (unique), `name`, `slug` (unique), `category_id`, `brand`, `price`, `old_price`, `stock`, `rating`, `review_count`, `image_url`, `badge`, `description`, `specs` (JSON), `is_published`, `created_at`, `updated_at` |
| `product_images` | Extra gallery pictures | `product_id`, `url`, `position` |
| `product_sources` | Where a scraped product came from | `product_id`, `source_name`, `source_url`, `source_price`, `scraped_at` |

Notes:

- Prices are whole Kenyan shillings (`45000`, not `45000.00`).
- `badge` is `'sale'`, `'new'` or empty.
- `updated_at` changes by itself whenever a product is edited.
- `specs` holds anything that varies by product, for example `{"screen":"55in","ram":"8GB"}`.
- Suggested SKU format: `CATEGORY-BRAND-MODEL-NN`, for example `TV-SAM-55Q60-01`.

---

## Option A: SQLite with `sqlite3`

### Install (Termux)

```bash
pkg install sqlite
```

### Create the database

```bash
sqlite3 nook.db < schema_sqlite.sql
```

Check it worked:

```bash
sqlite3 nook.db ".tables"
```

You should see `categories`, `product_images`, `product_sources` and `products`.

### Open it

```bash
sqlite3 nook.db
```

Then, inside the shell, run this **every time you open it**:

```sql
PRAGMA foreign_keys = ON;
```

SQLite does not enforce links between tables unless you ask. Without this line you could add a product to a category that does not exist. Type `.quit` to leave.

---

## Option B: PostgreSQL with `psql`

### Install (Termux)

```bash
pkg install postgresql
```

### Connect to a hosted database (for example Supabase)

Copy the connection string from your project's database settings, then keep it in a variable instead of typing it each time:

```bash
export DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/postgres'
psql "$DATABASE_URL" -f schema_postgres.sql
```

Never commit this connection string or paste it into a public repository. It contains your password.

### Or use a local database

```bash
createdb nook
psql nook -f schema_postgres.sql
```

Check it worked:

```bash
psql "$DATABASE_URL" -c '\dt'      # hosted
psql nook -c '\dt'                 # local
```

---

## Everyday tasks

The commands below work in both tools. Where they differ, both versions are shown. In the examples, run them inside `sqlite3 nook.db` or `psql`.

### Add a category

```sql
INSERT INTO categories (slug, name, icon)
VALUES ('phones', 'Phones & Tablets', 'phone')
ON CONFLICT (slug) DO NOTHING;
```

`icon` must match an icon name the website knows (`tv`, `phone`, `audio`, `fridge`, `washing`, `kitchen`, `computer`, `accessories`).

### Add a product

```sql
INSERT INTO products (sku, name, slug, category_id, brand, price, stock, image_url, description)
VALUES ('PH-SAM-A54-01', 'Samsung Galaxy A54', 'samsung-galaxy-a54',
        (SELECT id FROM categories WHERE slug = 'phones'),
        'Samsung', 45000, 14,
        'https://example.com/a54.jpg', '6.4-inch AMOLED display.')
ON CONFLICT (sku) DO NOTHING;
```

`ON CONFLICT (sku) DO NOTHING` means running it twice does not create a duplicate. Looking up the category by slug means you do not need to know its number.

### Change a price or put a product on sale

```sql
UPDATE products
SET price = 43500, old_price = 45000, badge = 'sale'
WHERE sku = 'PH-SAM-A54-01';
```

### Change stock

```sql
UPDATE products SET stock = 0 WHERE sku = 'PH-SAM-A54-01';
```

### Hide or show a product

| | Hide | Show |
| --- | --- | --- |
| SQLite | `UPDATE products SET is_published = 0 WHERE sku = '...';` | `... SET is_published = 1 ...` |
| PostgreSQL | `UPDATE products SET is_published = FALSE WHERE sku = '...';` | `... SET is_published = TRUE ...` |

### Add a gallery image or a source link

```sql
INSERT INTO product_images (product_id, url, position)
SELECT id, 'https://example.com/a54-2.jpg', 1
FROM products WHERE sku = 'PH-SAM-A54-01';

INSERT INTO product_sources (product_id, source_name, source_url, source_price, scraped_at)
SELECT id, 'jumia', 'https://example.com/p/1', 44000, '2026-12-02'
FROM products WHERE sku = 'PH-SAM-A54-01';
```

### Look things up

```sql
-- latest products with their category
SELECT p.sku, p.name, c.name AS category, p.price, p.stock
FROM products p JOIN categories c ON c.id = p.category_id
ORDER BY p.created_at DESC LIMIT 20;

-- how many products per category
SELECT c.name, COUNT(*) AS products
FROM products p JOIN categories c ON c.id = p.category_id
GROUP BY c.name ORDER BY products DESC;

-- running low on stock
SELECT sku, name, stock FROM products WHERE stock <= 3 ORDER BY stock;

-- discounted products
SELECT sku, name, price, old_price FROM products WHERE old_price IS NOT NULL;
```

### Read a value from `specs`

```sql
-- SQLite
SELECT name, json_extract(specs, '$.ram') FROM products;

-- PostgreSQL
SELECT name, specs->>'ram' FROM products;
```

### Run a saved SQL file

```bash
sqlite3 nook.db < my_changes.sql        # SQLite
psql "$DATABASE_URL" -f my_changes.sql  # PostgreSQL
```

---

## Safety rules

The database refuses data that would break the store. Each of these fails with an error instead of saving:

- a negative price or stock
- an `old_price` that is not higher than `price`
- a rating outside 0 to 5
- a duplicate `sku` or `slug`
- a product pointing at a category that does not exist (SQLite needs `PRAGMA foreign_keys = ON;`)
- a `badge` other than `sale` or `new`

An error does not damage anything. Fix the value and run the command again.

---

## Backups and resets

**Back up before big changes.**

```bash
sqlite3 nook.db ".backup nook-backup.db"   # SQLite
pg_dump "$DATABASE_URL" > nook-backup.sql  # PostgreSQL
```

**Start over (this deletes all data).**

```bash
rm nook.db && sqlite3 nook.db < schema_sqlite.sql   # SQLite
```

```sql
-- PostgreSQL: run in psql, then run schema_postgres.sql again
DROP TABLE IF EXISTS product_sources, product_images, products, categories CASCADE;
```

---

## SQLite and PostgreSQL differences

| | SQLite | PostgreSQL |
| --- | --- | --- |
| True/false columns | `0` and `1` | `FALSE` and `TRUE` |
| Auto ids | `INTEGER PRIMARY KEY AUTOINCREMENT` | `GENERATED ALWAYS AS IDENTITY` |
| Specs column | text that must be valid JSON | `JSONB` |
| Timestamps | text, set with `datetime('now')` | `TIMESTAMPTZ`, set with `now()` |
| Table links enforced | only after `PRAGMA foreign_keys = ON;` | always |

---

## Tested

Both schema files were run against real databases (SQLite 3.53 and PostgreSQL 16), and every example above was run on both. Bad data was confirmed to be rejected for a negative price, a duplicate SKU, a too-low `old_price` and a missing category on both databases, and for an out-of-range rating on PostgreSQL. Running a schema file a second time changes nothing.
