CREATE TABLE IF NOT EXISTS backups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL, -- 'full', 'incremental', 'differential'
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'running', 'completed', 'failed'
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_count INTEGER DEFAULT 0,
    total_size BIGINT DEFAULT 0,
    compressed_size BIGINT DEFAULT 0,
    backup_path VARCHAR(500),
    schedule VARCHAR(100), -- cron expression
    retention_days INTEGER DEFAULT 30,
    error_message TEXT,
    progress INTEGER DEFAULT 0,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_backups_user_id ON backups(user_id);
CREATE INDEX IF NOT EXISTS idx_backups_status ON backups(status);
CREATE INDEX IF NOT EXISTS idx_backups_type ON backups(type);
CREATE INDEX IF NOT EXISTS idx_backups_created_at ON backups(created_at);

CREATE TRIGGER update_backups_updated_at 
    BEFORE UPDATE ON backups 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
