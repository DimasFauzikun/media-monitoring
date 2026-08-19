CREATE TABLE IF NOT EXISTS mentions (
    id SERIAL PRIMARY KEY,
    external_id VARCHAR(255),
    source VARCHAR(255) NOT NULL,
    title TEXT,
    content TEXT,
    url TEXT,
    author VARCHAR(255),
    published_at TIMESTAMPTZ,
    engagement INT DEFAULT 0,
    content_hash CHAR(64) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mentions_source ON mentions(source);
CREATE INDEX IF NOT EXISTS idx_mentions_published_at ON mentions(published_at);
CREATE INDEX IF NOT EXISTS idx_mentions_content_hash ON mentions(content_hash);