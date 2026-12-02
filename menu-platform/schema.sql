CREATE TABLE IF NOT EXISTS docs (
  coll TEXT NOT NULL,            -- cats | items | offers
  id TEXT NOT NULL,
  data TEXT NOT NULL,            -- JSON
  PRIMARY KEY (coll, id)
);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_no TEXT NOT NULL,
  lines TEXT NOT NULL,           -- JSON, prices computed on the server
  note TEXT,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at);
CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_attempts ON attempts(ip, ts);
