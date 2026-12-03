-- Nook Electronics database (SQLite). Build with:  sqlite3 nook.db < schema_sqlite.sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,              -- 'tvs' (used in ?cat= URLs)
  name        TEXT NOT NULL,                     -- 'TVs'
  icon        TEXT NOT NULL DEFAULT 'accessories', -- key into ICONS map in js/common.js
  parent_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL, -- optional sub-categories
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  sku          TEXT NOT NULL UNIQUE,             -- e.g. TV-SAM-55Q60-01
  name         TEXT NOT NULL,
  slug         TEXT NOT NULL UNIQUE,             -- for friendly URLs / duplicate checks
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  brand        TEXT,
  price        INTEGER NOT NULL CHECK (price >= 0),          -- KSh, whole shillings
  old_price    INTEGER CHECK (old_price IS NULL OR old_price > price),
  stock        INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  rating       REAL    NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  review_count INTEGER NOT NULL DEFAULT 0,
  image_url    TEXT,                             -- main picture
  badge        TEXT CHECK (badge IN ('sale','new')),  -- NULL = none
  description  TEXT,
  specs        TEXT CHECK (specs IS NULL OR json_valid(specs)), -- JSON: {"screen":"55in","ram":"8GB"}
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0,1)),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- extra pictures (position 1 = first gallery image)
CREATE TABLE IF NOT EXISTS product_images (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,
  position    INTEGER NOT NULL DEFAULT 1,
  UNIQUE (product_id, position)
);

-- where the scraper found it: lets you re-check prices later
CREATE TABLE IF NOT EXISTS product_sources (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  source_name   TEXT NOT NULL,                   -- 'jumia', 'kilimall'...
  source_url    TEXT NOT NULL,
  source_price  INTEGER,
  scraped_at    TEXT,
  UNIQUE (product_id, source_url)
);

CREATE INDEX IF NOT EXISTS idx_products_category  ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_published ON products(is_published, created_at);
CREATE INDEX IF NOT EXISTS idx_products_brand     ON products(brand);

CREATE TRIGGER IF NOT EXISTS trg_products_updated
AFTER UPDATE ON products FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN UPDATE products SET updated_at = datetime('now') WHERE id = NEW.id; END;
