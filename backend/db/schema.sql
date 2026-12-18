-- Zenith Systems database (PostgreSQL on Supabase)
-- Run by `npm run setup` (or paste into Supabase -> SQL Editor). It RESETS the store tables, then rebuilds them.

DROP VIEW  IF EXISTS laptop_ratings;
DROP TABLE IF EXISTS order_status_history, order_items, orders, reviews, cart_items, addresses,
                     laptop_use_cases, laptops, promo_codes, users CASCADE;
DROP FUNCTION IF EXISTS set_updated_at() CASCADE;

-- Keeps every updated_at column correct without the API having to remember it.
CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- 1. Accounts (passwords are bcrypt hashes, never plain text)
CREATE TABLE users (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 2. Catalog
CREATE TABLE laptops (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug          VARCHAR(191) NOT NULL UNIQUE,
  brand         VARCHAR(50)  NOT NULL,
  model         VARCHAR(150) NOT NULL,
  category      VARCHAR(20)  NOT NULL CHECK (category IN ('everyday','work','gaming','creator','programming','chromebook','two_in_one','macbook','budget')),
  price_php     INT          NOT NULL CHECK (price_php > 0),
  cpu           VARCHAR(150) NOT NULL,
  gpu           VARCHAR(150),
  ram_gb        INT          NOT NULL CHECK (ram_gb > 0),
  storage_gb    INT          NOT NULL CHECK (storage_gb > 0),
  display       VARCHAR(150),
  battery_hours NUMERIC(4,1),
  weight_kg     NUMERIC(3,2),
  os            VARCHAR(100) NOT NULL,
  image_url     VARCHAR(255),
  summary       TEXT,
  stock_qty     INT          NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),   -- the database itself refuses negative stock
  release_year  INT,
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_laptops_category ON laptops (category);
CREATE INDEX idx_laptops_brand    ON laptops (brand);
CREATE INDEX idx_laptops_price    ON laptops (price_php);
CREATE TRIGGER trg_laptops_updated BEFORE UPDATE ON laptops FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE laptop_use_cases (
  laptop_id INT         NOT NULL REFERENCES laptops(id) ON DELETE CASCADE,
  use_case  VARCHAR(20) NOT NULL CHECK (use_case IN ('school','office','creating','gaming','programming')),
  PRIMARY KEY (laptop_id, use_case)
);

-- 3. Promo codes (managed by admins, checked by the server at checkout)
CREATE TABLE promo_codes (
  code             VARCHAR(30)  PRIMARY KEY CHECK (code = upper(code)),
  description      VARCHAR(150) NOT NULL,
  discount_percent INT          NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
  min_spend_php    INT          NOT NULL DEFAULT 0 CHECK (min_spend_php >= 0),
  expires_at       TIMESTAMPTZ,
  is_active        BOOLEAN      NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 4. Shopping
CREATE TABLE cart_items (
  id        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id   INT NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  laptop_id INT NOT NULL REFERENCES laptops(id) ON DELETE CASCADE,
  quantity  INT NOT NULL CHECK (quantity > 0),
  added_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, laptop_id)
);

CREATE TABLE addresses (
  id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        INT          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label          VARCHAR(60)  NOT NULL,
  first_name     VARCHAR(60)  NOT NULL,
  middle_initial VARCHAR(2),
  last_name      VARCHAR(60)  NOT NULL,
  mobile         VARCHAR(10)  NOT NULL,
  backup_mobile  VARCHAR(10),
  street         VARCHAR(150) NOT NULL,
  subdivision    VARCHAR(100),
  zip            VARCHAR(10),
  city           VARCHAR(80)  NOT NULL,
  province       VARCHAR(80)  NOT NULL,
  country        VARCHAR(60)  NOT NULL DEFAULT 'Philippines',
  region         VARCHAR(60)  NOT NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_addresses_user ON addresses (user_id);

-- 5. Orders. Prices are copied into the order, so later price changes never rewrite history.
CREATE TABLE orders (
  id                INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id           INT          NOT NULL REFERENCES users(id),
  subtotal_php      INT          NOT NULL,
  discount_php      INT          NOT NULL DEFAULT 0,
  delivery_fee_php  INT          NOT NULL DEFAULT 0,
  total_php         INT          NOT NULL,
  promo_code        VARCHAR(30)  REFERENCES promo_codes(code) ON UPDATE CASCADE ON DELETE SET NULL,
  payment_method    VARCHAR(40)  NOT NULL,
  region            VARCHAR(60)  NOT NULL,
  branch            VARCHAR(60)  NOT NULL,
  ship_name         VARCHAR(150) NOT NULL,
  ship_phone        VARCHAR(20)  NOT NULL,
  ship_backup_phone VARCHAR(20),
  ship_address      VARCHAR(500) NOT NULL,
  status            VARCHAR(20)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','shipped','delivered','cancelled')),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CHECK (total_php = subtotal_php - discount_php + delivery_fee_php)
);
CREATE INDEX idx_orders_user   ON orders (user_id);
CREATE INDEX idx_orders_status ON orders (status);
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE order_items (
  id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id       INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  laptop_id      INT NOT NULL REFERENCES laptops(id),          -- a laptop with orders cannot be deleted (only hidden)
  quantity       INT NOT NULL CHECK (quantity > 0),
  unit_price_php INT NOT NULL CHECK (unit_price_php > 0),
  UNIQUE (order_id, laptop_id)
);
CREATE INDEX idx_order_items_laptop ON order_items (laptop_id);

-- Every status change is recorded, which powers the order tracking timeline.
CREATE TABLE order_status_history (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id   INT         NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     VARCHAR(20) NOT NULL,
  note       VARCHAR(200),
  changed_by INT         REFERENCES users(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_status_history_order ON order_status_history (order_id);

-- 6. Reviews: one per customer per laptop
CREATE TABLE reviews (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  laptop_id  INT           NOT NULL REFERENCES laptops(id) ON DELETE CASCADE,
  user_id    INT           NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  rating     SMALLINT      NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title      VARCHAR(100),
  body       VARCHAR(1000) NOT NULL,
  created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
  UNIQUE (laptop_id, user_id)
);

-- Average rating per laptop, worked out by the database.
CREATE VIEW laptop_ratings WITH (security_invoker = true) AS
  SELECT laptop_id, ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS review_count
  FROM reviews GROUP BY laptop_id;

-- Security: Row Level Security ON with no policies = Supabase's public Data API can read or write nothing.
-- Only the Zenith API (connecting as the database owner) can reach the data, and it enforces the rules.
ALTER TABLE users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE laptops              ENABLE ROW LEVEL SECURITY;
ALTER TABLE laptop_use_cases     ENABLE ROW LEVEL SECURITY;
ALTER TABLE promo_codes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items           ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses            ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders               ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items          ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews              ENABLE ROW LEVEL SECURITY;
