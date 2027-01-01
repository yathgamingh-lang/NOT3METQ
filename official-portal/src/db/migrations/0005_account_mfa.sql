CREATE TABLE IF NOT EXISTS account_mfa (
  user_uid TEXT PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  email_code_hash TEXT,
  email_code_expires_at TIMESTAMP,
  email_code_attempts INTEGER NOT NULL DEFAULT 0,
  email_last_sent_at TIMESTAMP,
  email_verified_at TIMESTAMP,
  pending_secret_ciphertext TEXT,
  totp_secret_ciphertext TEXT,
  enabled_at TIMESTAMP,
  recovery_hashes TEXT,
  recovery_acknowledged_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_account_mfa_deadline ON account_mfa (enabled_at, recovery_acknowledged_at);

ALTER TABLE account_mfa ADD COLUMN IF NOT EXISTS email_last_sent_at TIMESTAMP;
