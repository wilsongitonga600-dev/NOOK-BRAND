-- Nook Electronics database (Postgres / Supabase). Run with:  psql "$DATABASE_URL" -f schema_postgres.sql
BEGIN;

CREATE TABLE IF NOT EXISTS public.categories (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL DEFAULT 'accessories',
  parent_id   BIGINT REFERENCES public.categories(id) ON DELETE SET NULL,
  sort_order  INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.products (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku          TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  slug         TEXT NOT NULL UNIQUE,
  category_id  BIGINT NOT NULL REFERENCES public.categories(id),
  brand        TEXT,
  price        INT  NOT NULL CHECK (price >= 0),
  old_price    INT  CHECK (old_price IS NULL OR old_price > price),
  stock        INT  NOT NULL DEFAULT 0 CHECK (stock >= 0),
  rating       NUMERIC(2,1) NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  review_count INT  NOT NULL DEFAULT 0,
  image_url    TEXT,
  badge        TEXT CHECK (badge IN ('sale','new')),
  description  TEXT,
  specs        JSONB,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id  BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,
  position    INT NOT NULL DEFAULT 1,
  UNIQUE (product_id, position)
);

CREATE TABLE IF NOT EXISTS public.product_sources (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id    BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  source_name   TEXT NOT NULL,
  source_url    TEXT NOT NULL,
  source_price  INT,
  scraped_at    TIMESTAMPTZ,
  UNIQUE (product_id, source_url)
);

CREATE INDEX IF NOT EXISTS idx_products_category  ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_published ON public.products(is_published, created_at);
CREATE INDEX IF NOT EXISTS idx_products_brand     ON public.products(brand);

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_products_updated ON public.products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMIT;
