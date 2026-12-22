-- Money is stored in kopecks or cents, exchange rates multiplied by 1,000,000.

CREATE TABLE meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL
) STRICT;
INSERT INTO meta (id, revision) VALUES (1, 0);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'EUR', 'UAH')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  rate INTEGER CHECK (rate > 0),
  note TEXT NOT NULL DEFAULT ''
) STRICT;

CREATE TABLE year_settings (
  year INTEGER PRIMARY KEY,
  income_limit INTEGER NOT NULL CHECK (income_limit > 0),
  esv_monthly INTEGER NOT NULL CHECK (esv_monthly >= 0)
) STRICT;

CREATE TABLE openings (
  year INTEGER PRIMARY KEY,
  through_quarter INTEGER NOT NULL CHECK (through_quarter BETWEEN 1 AND 3),
  income INTEGER NOT NULL CHECK (income >= 0),
  single_tax INTEGER NOT NULL CHECK (single_tax >= 0),
  levy INTEGER NOT NULL CHECK (levy >= 0)
) STRICT;

CREATE TABLE declarations (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  quarter INTEGER NOT NULL CHECK (quarter BETWEEN 1 AND 4),
  declared_at TEXT NOT NULL,
  unlocked_at TEXT,
  income_limit INTEGER NOT NULL,
  ytd_income INTEGER NOT NULL,
  ytd_single_tax INTEGER NOT NULL,
  ytd_levy INTEGER NOT NULL,
  income INTEGER NOT NULL,
  single_tax INTEGER NOT NULL,
  levy INTEGER NOT NULL
) STRICT;
CREATE UNIQUE INDEX one_lock_per_quarter ON declarations (year, quarter) WHERE unlocked_at IS NULL;

CREATE TABLE esv_amounts (
  year INTEGER NOT NULL,
  quarter INTEGER NOT NULL CHECK (quarter BETWEEN 1 AND 4),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  PRIMARY KEY (year, quarter)
) STRICT;

CREATE TABLE tax_payments (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  quarter INTEGER NOT NULL CHECK (quarter BETWEEN 1 AND 4),
  kind TEXT NOT NULL CHECK (kind IN ('singleTax', 'levy', 'esv')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  date TEXT NOT NULL
) STRICT;
