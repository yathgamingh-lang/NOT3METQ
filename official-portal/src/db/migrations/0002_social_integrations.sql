CREATE TABLE IF NOT EXISTS integration_connections (
  id SERIAL PRIMARY KEY,
  user_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_account_id TEXT,
  account_label TEXT,
  access_token_ciphertext TEXT NOT NULL,
  refresh_token_ciphertext TEXT,
  scopes TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_integration_connections_user_provider
  ON integration_connections(user_uid, provider);

CREATE TABLE IF NOT EXISTS integration_oauth_states (
  id SERIAL PRIMARY KEY,
  state_hash TEXT NOT NULL UNIQUE,
  user_uid TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  code_verifier_ciphertext TEXT,
  expires_at TIMESTAMP NOT NULL,
  consumed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_integration_oauth_states_expiry
  ON integration_oauth_states(expires_at);
CREATE INDEX IF NOT EXISTS idx_integration_oauth_states_user
  ON integration_oauth_states(user_uid);
