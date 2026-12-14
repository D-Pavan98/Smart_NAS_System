-- ============================================================
-- Migration 006: Auth / Sharing / Folder patches
-- Smart Adaptive NAS – Group 10
-- ============================================================

-- 1) Add role column to users (if not present)
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user';

-- 2) Refresh tokens table
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token      VARCHAR(512) UNIQUE NOT NULL,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token   ON refresh_tokens(token);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- 3) File permissions (Canva-style sharing)
CREATE TABLE IF NOT EXISTS file_permissions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id     UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    granted_to  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    granted_by  UUID REFERENCES users(id) ON DELETE SET NULL,
    permission  VARCHAR(20) NOT NULL DEFAULT 'read',   -- 'read' | 'write'
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(file_id, granted_to)
);
CREATE INDEX IF NOT EXISTS idx_file_perms_file_id    ON file_permissions(file_id);
CREATE INDEX IF NOT EXISTS idx_file_perms_granted_to ON file_permissions(granted_to);

-- 4) Make folders.path optional (some inserts don't supply it)
ALTER TABLE folders ALTER COLUMN path SET DEFAULT '';
