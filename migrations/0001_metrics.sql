-- Anonymous usage: a visitor is a random id kept by the browser. No names, no IPs.
CREATE TABLE visits (
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  mobile INTEGER NOT NULL,
  PRIMARY KEY (day, visitor)
) WITHOUT ROWID;

CREATE TABLE duels (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  mode TEXT NOT NULL,
  deck0 TEXT NOT NULL,
  deck1 TEXT NOT NULL,
  visitor0 TEXT,
  visitor1 TEXT,
  -- Empty until the duel ends: what stays empty was abandoned
  winner INTEGER,
  reason TEXT,
  turns INTEGER,
  seconds INTEGER
) WITHOUT ROWID;
