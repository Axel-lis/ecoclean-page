PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS catalog (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL CHECK (version > 0),
  products TEXT NOT NULL CHECK (json_valid(products)),
  settings TEXT NOT NULL CHECK (json_valid(settings))
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  input_hash TEXT NOT NULL,
  input TEXT NOT NULL CHECK (json_valid(input)),
  result TEXT NOT NULL CHECK (json_valid(result)),
  status TEXT NOT NULL CHECK (status IN ('requested','owner_confirmed','delivered','cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  quote TEXT NOT NULL CHECK (json_valid(quote)),
  total_minor INTEGER NOT NULL CHECK (total_minor >= 0),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  product_id TEXT NOT NULL,
  presentation_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity < 0),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS movements_sale ON stock_movements(sale_id);
CREATE TABLE IF NOT EXISTS sessions (
  slot INTEGER PRIMARY KEY CHECK (slot BETWEEN 1 AND 100),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0 CHECK (revoked IN (0,1))
);
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY CHECK (bucket IN ('login','orders','events')),
  window INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK (count >= 0)
);
CREATE TABLE IF NOT EXISTS events (
  name TEXT PRIMARY KEY CHECK (name IN ('catalog_view','product_view','cart_created','whatsapp_opened','assistant_used')),
  count INTEGER NOT NULL CHECK (count >= 0)
);
CREATE TABLE IF NOT EXISTS editorial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  version INTEGER NOT NULL CHECK (version > 0),
  data TEXT NOT NULL CHECK (json_valid(data))
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation TEXT NOT NULL,
  details TEXT NOT NULL CHECK (json_valid(details)),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS product_interest (
  product_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK (name IN ('product_view','cart_added')),
  count INTEGER NOT NULL CHECK (count >= 0),
  PRIMARY KEY (product_id,name)
);
