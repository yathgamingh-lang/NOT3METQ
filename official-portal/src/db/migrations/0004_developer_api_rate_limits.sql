ALTER TABLE developer_api_keys ADD COLUMN IF NOT EXISTS window_started_at TIMESTAMP;
ALTER TABLE developer_api_keys ADD COLUMN IF NOT EXISTS request_count INTEGER NOT NULL DEFAULT 0;
