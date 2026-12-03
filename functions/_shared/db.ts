import {
  D1Database,
  GuestUsageRecord,
  TokenPackageId,
  UserRecord,
  UserRole,
  UserStatus,
  WorkspaceRecord,
  WorkspaceStatus,
} from './types';

export const SUPER_ADMIN_EMAIL = 'hogthawne@gmail.com';
export const DEFAULT_WORKSPACE_ID = 'ws-default';
export const DEFAULT_MEMBER_TOKEN_LIMIT = 100_000;
export const DEFAULT_WORKSPACE_TOKEN_QUOTA = 5_000_000;
export const GUEST_DAILY_LIMIT = 5_000;

export const TOKEN_PACKAGES: Record<
  TokenPackageId,
  { id: TokenPackageId; name: string; label: string; tokens: number }
> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    label: 'Starter — 1M tokens',
    tokens: 1_000_000,
  },
  business: {
    id: 'business',
    name: 'Business',
    label: 'Business — 5M tokens',
    tokens: 5_000_000,
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    label: 'Enterprise — 20M tokens',
    tokens: 20_000_000,
  },
};

export interface SchemaProfile {
  workspaceCols: Set<string>;
  userCols: Set<string>;
  usageLogCols: Set<string>;
  guestUsageCols: Set<string>;
}

let cachedProfile: SchemaProfile | null = null;

async function getTableColumns(db: D1Database, tableName: string): Promise<Set<string>> {
  try {
    const res = await db.prepare(`PRAGMA table_info(${tableName})`).all<{ name: string }>();
    return new Set((res.results || []).map((r) => r.name));
  } catch {
    return new Set();
  }
}

/** Generate exact 8-character uppercase alphanumeric Invite Code */
export function generateInviteCode(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < bytes.length; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

/** Generate clean URL-safe slug with random 4-char suffix */
export function generateWorkspaceSlug(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const suffix = generateInviteCode(4).toLowerCase();
  return `${base || 'workspace'}-${suffix}`;
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim();
  if (xff) return xff;
  return '127.0.0.1';
}

export async function ensureSchemaAndProfile(db: D1Database): Promise<SchemaProfile> {
  if (cachedProfile) return cachedProfile;

  let workspaceCols = await getTableColumns(db, 'workspaces');
  if (workspaceCols.size === 0) {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS workspaces (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT DEFAULT '',
          domain TEXT DEFAULT '',
          invite_code TEXT UNIQUE,
          custom_openrouter_key TEXT DEFAULT '',
          status TEXT NOT NULL DEFAULT 'active',
          total_token_quota INTEGER NOT NULL DEFAULT 5000000,
          tokens_used INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();
    workspaceCols = await getTableColumns(db, 'workspaces');
  } else {
    if (!workspaceCols.has('invite_code')) {
      try {
        await db.prepare("ALTER TABLE workspaces ADD COLUMN invite_code TEXT DEFAULT ''").run();
      } catch {
        // ignore
      }
    }
    if (!workspaceCols.has('slug')) {
      try {
        await db.prepare("ALTER TABLE workspaces ADD COLUMN slug TEXT DEFAULT ''").run();
      } catch {
        // ignore
      }
    }
    if (!workspaceCols.has('custom_openrouter_key')) {
      try {
        await db
          .prepare("ALTER TABLE workspaces ADD COLUMN custom_openrouter_key TEXT DEFAULT ''")
          .run();
      } catch {
        // ignore
      }
    }
    if (!workspaceCols.has('status')) {
      try {
        await db
          .prepare("ALTER TABLE workspaces ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
          .run();
      } catch {
        // ignore
      }
    }
    workspaceCols = await getTableColumns(db, 'workspaces');
  }

  let userCols = await getTableColumns(db, 'users');
  if (userCols.size === 0) {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL DEFAULT '',
          picture TEXT DEFAULT '',
          role TEXT NOT NULL DEFAULT 'member',
          workspace_id TEXT DEFAULT NULL,
          token_limit INTEGER NOT NULL DEFAULT 100000,
          tokens_used INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'active',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();
    userCols = await getTableColumns(db, 'users');
  } else if (!userCols.has('status')) {
    try {
      await db
        .prepare("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
        .run();
    } catch {
      // ignore
    }
    userCols = await getTableColumns(db, 'users');
  }

  let usageLogCols = await getTableColumns(db, 'usage_logs');
  if (usageLogCols.size === 0) {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS usage_logs (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          workspace_id TEXT NOT NULL,
          model TEXT NOT NULL,
          prompt_tokens INTEGER NOT NULL DEFAULT 0,
          completion_tokens INTEGER NOT NULL DEFAULT 0,
          total_tokens INTEGER NOT NULL DEFAULT 0,
          plugin_used TEXT DEFAULT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();
    usageLogCols = await getTableColumns(db, 'usage_logs');
  }

  let guestUsageCols = await getTableColumns(db, 'guest_usage');
  if (guestUsageCols.size === 0) {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS guest_usage (
          ip_address TEXT PRIMARY KEY,
          tokens_used INTEGER NOT NULL DEFAULT 0,
          last_reset_date TEXT NOT NULL DEFAULT (date('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();
    guestUsageCols = await getTableColumns(db, 'guest_usage');
  }

  cachedProfile = { workspaceCols, userCols, usageLogCols, guestUsageCols };
  return cachedProfile;
}

// ============================================================================
// Guest Usage (IP-based daily 5,000 token limit in guest_usage table)
// ============================================================================
export async function getOrResetGuestUsage(
  db: D1Database,
  profile: SchemaProfile,
  ipAddress: string
): Promise<GuestUsageRecord> {
  const ipCol = profile.guestUsageCols.has('ip_address')
    ? 'ip_address'
    : profile.guestUsageCols.has('ip')
    ? 'ip'
    : 'ip_address';
  const today = getTodayIsoDate();

  const row = await db
    .prepare(`SELECT * FROM guest_usage WHERE ${ipCol} = ?`)
    .bind(ipAddress)
    .first<Record<string, unknown>>();

  if (!row) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO guest_usage (${ipCol}, tokens_used, last_reset_date) VALUES (?, 0, ?)`
      )
      .bind(ipAddress, today)
      .run();
    return { ip_address: ipAddress, tokens_used: 0, last_reset_date: today };
  }

  const lastReset = String(row.last_reset_date || '');
  if (lastReset !== today) {
    const updateSql = profile.guestUsageCols.has('updated_at')
      ? `UPDATE guest_usage SET tokens_used = 0, last_reset_date = ?, updated_at = datetime('now') WHERE ${ipCol} = ?`
      : `UPDATE guest_usage SET tokens_used = 0, last_reset_date = ? WHERE ${ipCol} = ?`;
    await db.prepare(updateSql).bind(today, ipAddress).run();
    return { ip_address: ipAddress, tokens_used: 0, last_reset_date: today };
  }

  return {
    ip_address: ipAddress,
    tokens_used: Number(row.tokens_used ?? 0),
    last_reset_date: lastReset || today,
  };
}

export async function incrementGuestUsage(
  db: D1Database,
  profile: SchemaProfile,
  ipAddress: string,
  deltaTokens: number
): Promise<GuestUsageRecord> {
  const current = await getOrResetGuestUsage(db, profile, ipAddress);
  const ipCol = profile.guestUsageCols.has('ip_address')
    ? 'ip_address'
    : profile.guestUsageCols.has('ip')
    ? 'ip'
    : 'ip_address';
  const today = getTodayIsoDate();
  const safeDelta = Math.max(0, Math.round(deltaTokens));

  if (safeDelta > 0) {
    const updateSql = profile.guestUsageCols.has('updated_at')
      ? `UPDATE guest_usage SET tokens_used = COALESCE(tokens_used, 0) + ?, last_reset_date = ?, updated_at = datetime('now') WHERE ${ipCol} = ?`
      : `UPDATE guest_usage SET tokens_used = COALESCE(tokens_used, 0) + ?, last_reset_date = ? WHERE ${ipCol} = ?`;
    await db.prepare(updateSql).bind(safeDelta, today, ipAddress).run();
  }

  return {
    ip_address: ipAddress,
    tokens_used: current.tokens_used + safeDelta,
    last_reset_date: today,
  };
}

// ============================================================================
// Normalization & CRUD Helpers
// ============================================================================
export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 12) return `${trimmed.slice(0, 4)}••••`;
  return `${trimmed.slice(0, 10)}••••${trimmed.slice(-4)}`;
}

export function normalizeWorkspaceRow(row: Record<string, unknown>): WorkspaceRecord {
  let status: WorkspaceStatus = 'active';
  if ('status' in row && typeof row.status === 'string') {
    const s = row.status.toLowerCase();
    if (s === 'pending') status = 'pending';
    else if (s === 'locked' || s === 'suspended' || s === 'inactive' || s === 'disabled') {
      status = 'locked';
    }
  } else if ('is_locked' in row && Boolean(Number(row.is_locked))) {
    status = 'locked';
  } else if ('is_active' in row && row.is_active !== undefined && !Boolean(Number(row.is_active))) {
    status = 'locked';
  }

  const rawName = String(row.name ?? 'GOAI WORKER').trim();
  const normalizedName =
    rawName.toLowerCase() === 'novaai default workspace' ||
    rawName.toLowerCase() === 'novaai workspace'
      ? 'GOAI WORKER'
      : rawName;

  const rawCustomKey = String(row.custom_openrouter_key ?? '').trim();

  return {
    id: String(row.id ?? ''),
    name: normalizedName,
    slug: String(row.slug ?? ''),
    domain: String(row.domain ?? ''),
    invite_code: String(row.invite_code ?? ''),
    has_custom_openrouter_key: Boolean(rawCustomKey),
    custom_openrouter_key_masked: maskApiKey(rawCustomKey),
    is_locked: status === 'locked',
    status,
    total_token_quota: Number(row.total_token_quota ?? 0),
    tokens_used: Number(row.tokens_used ?? 0),
    created_at: String(row.created_at ?? ''),
  };
}

/** Server-only helper to fetch raw custom_openrouter_key (never exposed directly in public payloads) */
export async function getWorkspaceCustomOpenRouterKey(
  db: D1Database,
  workspaceId: string
): Promise<string> {
  if (!workspaceId) return '';
  const row = await db
    .prepare('SELECT custom_openrouter_key FROM workspaces WHERE id = ?')
    .bind(workspaceId)
    .first<{ custom_openrouter_key?: string }>();
  return String(row?.custom_openrouter_key ?? '').trim();
}

export function normalizeUserRow(row: Record<string, unknown>): UserRecord {
  const email = String(row.email ?? '').toLowerCase();
  const rawRole = String(row.role ?? 'member');
  const role: UserRole =
    email === SUPER_ADMIN_EMAIL
      ? 'super_admin'
      : rawRole === 'super_admin' || rawRole === 'workspace_admin' || rawRole === 'member'
      ? rawRole
      : 'member';

  const rawStatus = String(row.status ?? 'active').toLowerCase();
  const status: UserStatus = rawStatus === 'pending' ? 'pending' : 'active';

  const rawWsId = row.workspace_id;
  const workspaceId =
    rawWsId === null || rawWsId === undefined || String(rawWsId).trim() === ''
      ? null
      : String(rawWsId).trim();

  return {
    id: String(row.id ?? ''),
    email,
    name: String(row.name ?? email.split('@')[0] ?? ''),
    picture: String(row.picture ?? row.avatar_url ?? ''),
    role,
    status,
    workspace_id: workspaceId,
    token_limit: Number(row.token_limit ?? 0),
    tokens_used: Number(row.tokens_used ?? 0),
    created_at: String(row.created_at ?? ''),
  };
}

export async function ensureWorkspaceInviteCode(
  db: D1Database,
  profile: SchemaProfile,
  ws: WorkspaceRecord
): Promise<WorkspaceRecord> {
  if (ws.invite_code && ws.invite_code.trim()) return ws;
  if (!profile.workspaceCols.has('invite_code')) return ws;

  const newCode = generateInviteCode(8);
  await db
    .prepare('UPDATE workspaces SET invite_code = ? WHERE id = ?')
    .bind(newCode, ws.id)
    .run();
  return { ...ws, invite_code: newCode };
}

export async function ensureDefaultWorkspace(
  db: D1Database,
  profile: SchemaProfile
): Promise<WorkspaceRecord> {
  const existing = await db
    .prepare("SELECT * FROM workspaces WHERE status = 'active' ORDER BY rowid ASC LIMIT 1")
    .first<Record<string, unknown>>();
  if (existing) {
    return ensureWorkspaceInviteCode(db, profile, normalizeWorkspaceRow(existing));
  }

  const anyExisting = await db
    .prepare('SELECT * FROM workspaces ORDER BY rowid ASC LIMIT 1')
    .first<Record<string, unknown>>();
  if (anyExisting) {
    return ensureWorkspaceInviteCode(db, profile, normalizeWorkspaceRow(anyExisting));
  }

  return insertWorkspace(db, profile, {
    id: DEFAULT_WORKSPACE_ID,
    name: 'GOAI WORKER',
    slug: 'goai-worker',
    domain: '',
    invite_code: 'GOAI2026',
    total_token_quota: DEFAULT_WORKSPACE_TOKEN_QUOTA,
    status: 'active',
  });
}

export async function insertWorkspace(
  db: D1Database,
  profile: SchemaProfile,
  input: {
    id?: string;
    name: string;
    slug?: string;
    domain?: string;
    invite_code?: string;
    total_token_quota: number;
    status?: WorkspaceStatus;
  }
): Promise<WorkspaceRecord> {
  const id = input.id || `ws-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const status: WorkspaceStatus = input.status || 'active';
  const slug = (input.slug || generateWorkspaceSlug(input.name)).trim();
  const inviteCode = (input.invite_code || generateInviteCode(8)).toUpperCase();
  const cols: string[] = [];
  const vals: unknown[] = [];

  if (profile.workspaceCols.has('id')) {
    cols.push('id');
    vals.push(id);
  }
  if (profile.workspaceCols.has('name')) {
    cols.push('name');
    vals.push(input.name);
  }
  if (profile.workspaceCols.has('slug')) {
    cols.push('slug');
    vals.push(slug);
  }
  if (profile.workspaceCols.has('domain')) {
    cols.push('domain');
    vals.push(input.domain || '');
  }
  if (profile.workspaceCols.has('invite_code')) {
    cols.push('invite_code');
    vals.push(inviteCode);
  }
  if (profile.workspaceCols.has('status')) {
    cols.push('status');
    vals.push(status);
  }
  if (profile.workspaceCols.has('is_locked')) {
    cols.push('is_locked');
    vals.push(status === 'locked' ? 1 : 0);
  }
  if (profile.workspaceCols.has('is_active')) {
    cols.push('is_active');
    vals.push(status === 'active' ? 1 : 0);
  }
  if (profile.workspaceCols.has('total_token_quota')) {
    cols.push('total_token_quota');
    vals.push(Math.max(0, Math.round(input.total_token_quota)));
  }
  if (profile.workspaceCols.has('tokens_used')) {
    cols.push('tokens_used');
    vals.push(0);
  }

  const placeholders = cols.map(() => '?').join(', ');
  await db
    .prepare(`INSERT INTO workspaces (${cols.join(', ')}) VALUES (${placeholders})`)
    .bind(...vals)
    .run();

  const created = await db
    .prepare('SELECT * FROM workspaces WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();
  if (created) return normalizeWorkspaceRow(created);

  return normalizeWorkspaceRow({
    id,
    name: input.name,
    slug,
    domain: input.domain || '',
    invite_code: inviteCode,
    status,
    total_token_quota: input.total_token_quota,
    tokens_used: 0,
  });
}

export async function updateWorkspaceStatus(
  db: D1Database,
  profile: SchemaProfile,
  workspaceId: string,
  status: WorkspaceStatus
): Promise<void> {
  const sets: string[] = [];
  const vals: unknown[] = [];

  if (profile.workspaceCols.has('status')) {
    sets.push('status = ?');
    vals.push(status);
  }
  if (profile.workspaceCols.has('is_locked')) {
    sets.push('is_locked = ?');
    vals.push(status === 'locked' ? 1 : 0);
  }
  if (profile.workspaceCols.has('is_active')) {
    sets.push('is_active = ?');
    vals.push(status === 'active' ? 1 : 0);
  }
  if (profile.workspaceCols.has('updated_at')) {
    sets.push("updated_at = datetime('now')");
  }

  if (sets.length === 0) return;
  vals.push(workspaceId);
  await db
    .prepare(`UPDATE workspaces SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...vals)
    .run();
}

export async function insertUser(
  db: D1Database,
  profile: SchemaProfile,
  input: {
    id?: string;
    email: string;
    name: string;
    picture?: string;
    role: UserRole;
    status?: UserStatus;
    workspace_id: string | null;
    token_limit: number;
  }
): Promise<UserRecord> {
  const id = input.id || `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const email = input.email.trim().toLowerCase();
  const status: UserStatus = input.status || 'active';

  const runInsert = async (wsValue: string | null) => {
    const cols: string[] = [];
    const vals: unknown[] = [];

    if (profile.userCols.has('id')) {
      cols.push('id');
      vals.push(id);
    }
    if (profile.userCols.has('email')) {
      cols.push('email');
      vals.push(email);
    }
    if (profile.userCols.has('name')) {
      cols.push('name');
      vals.push(input.name || email.split('@')[0]);
    }
    if (profile.userCols.has('picture')) {
      cols.push('picture');
      vals.push(input.picture || '');
    } else if (profile.userCols.has('avatar_url')) {
      cols.push('avatar_url');
      vals.push(input.picture || '');
    }
    if (profile.userCols.has('role')) {
      cols.push('role');
      vals.push(input.role);
    }
    if (profile.userCols.has('workspace_id')) {
      cols.push('workspace_id');
      vals.push(wsValue);
    }
    if (profile.userCols.has('token_limit')) {
      cols.push('token_limit');
      vals.push(Math.max(0, Math.round(input.token_limit)));
    }
    if (profile.userCols.has('tokens_used')) {
      cols.push('tokens_used');
      vals.push(0);
    }
    if (profile.userCols.has('status')) {
      cols.push('status');
      vals.push(status);
    }

    const placeholders = cols.map(() => '?').join(', ');
    await db
      .prepare(`INSERT INTO users (${cols.join(', ')}) VALUES (${placeholders})`)
      .bind(...vals)
      .run();
  };

  try {
    await runInsert(input.workspace_id);
  } catch (err) {
    if (input.workspace_id === null) {
      await runInsert('');
    } else {
      throw err;
    }
  }

  const created = await db
    .prepare('SELECT * FROM users WHERE lower(email) = ?')
    .bind(email)
    .first<Record<string, unknown>>();
  return normalizeUserRow(
    created || {
      id,
      email,
      name: input.name,
      picture: input.picture || '',
      role: input.role,
      status,
      workspace_id: input.workspace_id,
      token_limit: input.token_limit,
      tokens_used: 0,
    }
  );
}

export async function clearUserWorkspace(
  db: D1Database,
  profile: SchemaProfile,
  userId: string
): Promise<void> {
  const runClear = async (wsVal: string | null) => {
    const sets = ['workspace_id = ?', "role = 'member'", 'token_limit = 0'];
    if (profile.userCols.has('status')) sets.push("status = 'active'");
    if (profile.userCols.has('updated_at')) sets.push("updated_at = datetime('now')");
    await db
      .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
      .bind(wsVal, userId)
      .run();
  };

  try {
    await runClear(null);
  } catch {
    await runClear('');
  }
}

export async function getUserByEmail(
  db: D1Database,
  email: string
): Promise<UserRecord | null> {
  const row = await db
    .prepare('SELECT * FROM users WHERE lower(email) = ?')
    .bind(email.trim().toLowerCase())
    .first<Record<string, unknown>>();
  return row ? normalizeUserRow(row) : null;
}

export async function getWorkspaceById(
  db: D1Database,
  workspaceId: string
): Promise<WorkspaceRecord | null> {
  if (!workspaceId) return null;
  const row = await db
    .prepare('SELECT * FROM workspaces WHERE id = ?')
    .bind(workspaceId)
    .first<Record<string, unknown>>();
  return row ? normalizeWorkspaceRow(row) : null;
}

export async function getWorkspaceByInviteCode(
  db: D1Database,
  inviteCode: string
): Promise<WorkspaceRecord | null> {
  const normalized = inviteCode.trim().toUpperCase();
  if (!normalized) return null;
  const row = await db
    .prepare('SELECT * FROM workspaces WHERE upper(invite_code) = ?')
    .bind(normalized)
    .first<Record<string, unknown>>();
  return row ? normalizeWorkspaceRow(row) : null;
}

export async function getWorkspaceActiveAllocatedTokens(
  db: D1Database,
  workspaceId: string,
  excludeUserId?: string
): Promise<number> {
  const res = await db
    .prepare('SELECT id, token_limit, status FROM users WHERE workspace_id = ?')
    .bind(workspaceId)
    .all<Record<string, unknown>>();
  return (res.results || []).reduce((sum, row) => {
    if (excludeUserId && String(row.id) === excludeUserId) return sum;
    if (String(row.status || 'active').toLowerCase() === 'pending') return sum;
    return sum + Number(row.token_limit ?? 0);
  }, 0);
}

export function evaluateQuotaStatus(
  user: UserRecord,
  workspace: WorkspaceRecord | null
): {
  allowed: boolean;
  code?: 'NO_WORKSPACE' | 'WORKSPACE_PENDING' | 'USER_PENDING' | 'WORKSPACE_LOCKED' | 'QUOTA_EXCEEDED';
  reason?: string;
  userRemaining: number;
  workspaceRemaining: number;
} {
  if (!workspace || !user.workspace_id) {
    return {
      allowed: false,
      code: 'NO_WORKSPACE',
      reason: 'Bạn chưa thuộc Workspace nào. Vui lòng tạo mới hoặc tham gia một Workspace.',
      userRemaining: 0,
      workspaceRemaining: 0,
    };
  }

  const userRemaining = Math.max(0, user.token_limit - user.tokens_used);
  const workspaceRemaining = Math.max(0, workspace.total_token_quota - workspace.tokens_used);

  if (workspace.status === 'pending' && user.role !== 'super_admin') {
    return {
      allowed: false,
      code: 'WORKSPACE_PENDING',
      reason: `Workspace "${workspace.name}" đang chờ Super Admin duyệt kích hoạt.`,
      userRemaining,
      workspaceRemaining,
    };
  }

  if (user.status === 'pending' && user.role !== 'super_admin') {
    return {
      allowed: false,
      code: 'USER_PENDING',
      reason: `Yêu cầu gia nhập Workspace "${workspace.name}" của bạn đang chờ Workspace Admin phê duyệt.`,
      userRemaining,
      workspaceRemaining,
    };
  }

  if (workspace.is_locked && user.role !== 'super_admin') {
    return {
      allowed: false,
      code: 'WORKSPACE_LOCKED',
      reason: `Workspace "${workspace.name}" hiện đang bị khóa. Vui lòng liên hệ quản trị viên.`,
      userRemaining,
      workspaceRemaining,
    };
  }

  // If workspace has its own custom OpenRouter API Key (BYOK), never block on system quota!
  if (workspace.has_custom_openrouter_key) {
    return { allowed: true, userRemaining, workspaceRemaining };
  }

  if (workspace.total_token_quota > 0 && workspace.tokens_used >= workspace.total_token_quota) {
    return {
      allowed: false,
      code: 'QUOTA_EXCEEDED',
      reason: `Workspace "${workspace.name}" đã dùng hết hạn mức ${workspace.total_token_quota.toLocaleString()} tokens. Hãy kết nối OpenRouter API Key riêng để sử dụng không giới hạn.`,
      userRemaining,
      workspaceRemaining,
    };
  }

  if (user.token_limit > 0 && user.tokens_used >= user.token_limit) {
    return {
      allowed: false,
      code: 'QUOTA_EXCEEDED',
      reason: `Tài khoản của bạn đã dùng hết hạn mức ${user.token_limit.toLocaleString()} tokens. Hãy kết nối OpenRouter API Key riêng cho Workspace hoặc yêu cầu cấp thêm hạn mức.`,
      userRemaining,
      workspaceRemaining,
    };
  }

  return { allowed: true, userRemaining, workspaceRemaining };
}
