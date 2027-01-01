CREATE TABLE IF NOT EXISTS developer_api_keys (
  id SERIAL PRIMARY KEY,
  user_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  last_used_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_developer_api_keys_user ON developer_api_keys(user_uid);
CREATE INDEX IF NOT EXISTS idx_developer_api_keys_status ON developer_api_keys(status);
