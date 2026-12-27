const path = require('path');
require('dotenv').config({ 
  path: path.resolve(__dirname, '../../.env'),
  override: true   // ← force overwrite any previously loaded values
});

console.log('Environment loaded:');
console.log(`DB_PORT: ${process.env.DB_PORT}`);
console.log(`DB_NAME: ${process.env.DB_NAME}`);
console.log(`DB_USER: ${process.env.DB_USER}`);
console.log(`DB_PASSWORD: ${process.env.DB_PASSWORD ? ' Loaded' : ' Not loaded'}`);
console.log('');

const { pool } = require('./db');

const sql = `
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

  CREATE TABLE IF NOT EXISTS comments (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    post_id          VARCHAR(255) NOT NULL,
    parent_id        UUID REFERENCES comments(id) ON DELETE CASCADE,
    author_id        VARCHAR(255) NOT NULL,
    author_username  VARCHAR(100) NOT NULL,
    author_name      VARCHAR(150),
    author_avatar    VARCHAR(500),
    body             TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    is_edited        BOOLEAN NOT NULL DEFAULT FALSE,
    is_deleted       BOOLEAN NOT NULL DEFAULT FALSE,
    like_count       INTEGER NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS comment_likes (
    comment_id UUID NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    user_id    VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (comment_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS comment_sync (
    post_id text PRIMARY KEY, version bigint DEFAULT 1, pending boolean DEFAULT true
  );
  CREATE OR REPLACE FUNCTION queue_comment_sync() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    INSERT INTO comment_sync(post_id) VALUES (NEW.post_id)
      ON CONFLICT(post_id) DO UPDATE SET version = comment_sync.version + 1, pending = true;
    RETURN NEW;
  END;
  $$;
  DROP TRIGGER IF EXISTS sync_counts ON comments;
  CREATE TRIGGER sync_counts AFTER INSERT OR UPDATE OF is_deleted ON comments
    FOR EACH ROW EXECUTE FUNCTION queue_comment_sync();
  INSERT INTO comment_sync(post_id) SELECT DISTINCT post_id FROM comments
    ON CONFLICT(post_id) DO UPDATE SET pending = true;

  CREATE INDEX IF NOT EXISTS idx_comments_post_id   ON comments(post_id);
  CREATE INDEX IF NOT EXISTS idx_comments_parent_id ON comments(parent_id);
  CREATE INDEX IF NOT EXISTS idx_comments_author_id ON comments(author_id);

  CREATE OR REPLACE FUNCTION update_updated_at_column()
  RETURNS TRIGGER AS $$
  BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
  $$ language 'plpgsql';

  DROP TRIGGER IF EXISTS update_comments_updated_at ON comments;
  CREATE TRIGGER update_comments_updated_at
    BEFORE UPDATE ON comments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Running comment-service migrations...');
    await client.query(sql);
    console.log('Migrations complete.');
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
