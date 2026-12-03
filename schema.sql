-- Cloudflare D1 Schema (binding: DB)
-- Tables: workspaces, users, usage_logs, guest_usage

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT DEFAULT '',
  domain TEXT DEFAULT '',
  invite_code TEXT UNIQUE,
  custom_openrouter_key TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'pending' | 'locked'
  total_token_quota INTEGER NOT NULL DEFAULT 1000000,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  picture TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'member', -- 'super_admin' | 'workspace_admin' | 'member'
  workspace_id TEXT DEFAULT NULL,
  token_limit INTEGER NOT NULL DEFAULT 100000,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'pending'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);

CREATE TABLE IF NOT EXISTS usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  plugin_used TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);

CREATE TABLE IF NOT EXISTS guest_usage (
  ip_address TEXT PRIMARY KEY,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  last_reset_date TEXT NOT NULL DEFAULT (date('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_workspaces_invite_code ON workspaces(invite_code);
CREATE INDEX IF NOT EXISTS idx_workspaces_slug ON workspaces(slug);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_workspace ON users(workspace_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_user ON usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_usage_logs_workspace ON usage_logs(workspace_id);

-- Default workspace & Super Admin seed
INSERT OR IGNORE INTO workspaces (id, name, slug, domain, invite_code, status, total_token_quota, tokens_used)
VALUES ('ws-default', 'GOAI WORKER', 'goai-worker', '', 'GOAI2026', 'active', 5000000, 0);

INSERT OR IGNORE INTO users (id, email, name, picture, role, workspace_id, token_limit, tokens_used, status)
VALUES ('usr-super-admin', 'hogthawne@gmail.com', 'Super Admin', '', 'super_admin', 'ws-default', 5000000, 0, 'active');
