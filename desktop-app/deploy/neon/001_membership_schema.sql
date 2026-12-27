-- NOTEMETQ membership schema (also initialized automatically by the API).
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 13 AND age <= 120),
  token_hash TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL DEFAULT 'unselected' CHECK (plan IN ('unselected','free','premium')),
  created_at BIGINT NOT NULL,
  activated_at BIGINT
);
CREATE TABLE IF NOT EXISTS authority_cards (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  age INTEGER NOT NULL,
  work TEXT NOT NULL,
  photo_url TEXT,
  signature_url TEXT,
  theme TEXT NOT NULL,
  background TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cards_member ON authority_cards(member_id);
