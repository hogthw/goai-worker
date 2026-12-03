import {
  AuthSession,
  BackendUser,
  BackendWorkspace,
  GuestUsageState,
  PublicWorkspaceSearchItem,
  QuotaStatus,
  SuperAdminSummary,
  SuperAdminWorkspaceItem,
  TokenPackageId,
  WorkspaceMembersResponse,
} from '../types';

export const GUEST_DAILY_LIMIT = 5_000;
export const FREE_WORKSPACE_TRIAL_QUOTA = 200_000;
export const DEFAULT_MEMBER_TOKEN_LIMIT = 50_000;

export const TOKEN_PACKAGE_OPTIONS: Array<{
  id: TokenPackageId;
  name: string;
  tokens: number;
  tokensLabel: string;
  badge?: string;
  description: string;
}> = [
  {
    id: 'starter',
    name: 'Starter',
    tokens: 1_000_000,
    tokensLabel: '1M tokens',
    description: 'Phù hợp nhóm nhỏ 2–5 nhân sự trải nghiệm & vận hành cơ bản.',
  },
  {
    id: 'business',
    name: 'Business',
    tokens: 5_000_000,
    tokensLabel: '5M tokens',
    badge: 'Phổ biến',
    description: 'Tối ưu cho đội ngũ 5–20 nhân sự sử dụng đa mô hình AI hằng ngày.',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tokens: 20_000_000,
    tokensLabel: '20M tokens',
    badge: 'Doanh nghiệp',
    description: 'Quy mô lớn nhiều phòng ban, phân bổ hạn mức linh hoạt theo team.',
  },
];

const AUTH_SESSION_STORAGE_KEY = 'novaai_auth_session_v1';
const PENDING_INVITE_CODE_KEY = 'novaai_pending_invite_code_v1';
const LOCAL_GUEST_FALLBACK_KEY = 'novaai_guest_usage_fallback_v1';

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.sessionToken || !parsed?.user?.email) {
      sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage issues
  }
}

export function savePendingInviteCode(code: string | null): void {
  try {
    if (!code) {
      sessionStorage.removeItem(PENDING_INVITE_CODE_KEY);
      return;
    }
    sessionStorage.setItem(PENDING_INVITE_CODE_KEY, code.trim().toUpperCase());
  } catch {
    // ignore
  }
}

export function loadPendingInviteCode(): string | null {
  try {
    const val = sessionStorage.getItem(PENDING_INVITE_CODE_KEY);
    return val ? val.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

/** Local fallback guest tracker only used when running pure Vite dev without Cloudflare Pages Functions */
export function loadLocalGuestFallback(): GuestUsageState {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(LOCAL_GUEST_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GuestUsageState;
      if (parsed.last_reset_date === today) {
        const used = Math.max(0, Number(parsed.tokens_used) || 0);
        return {
          tokens_used: used,
          limit: GUEST_DAILY_LIMIT,
          remaining: Math.max(0, GUEST_DAILY_LIMIT - used),
          last_reset_date: today,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    tokens_used: 0,
    limit: GUEST_DAILY_LIMIT,
    remaining: GUEST_DAILY_LIMIT,
    last_reset_date: today,
  };
}

export function saveLocalGuestFallback(state: GuestUsageState): void {
  try {
    localStorage.setItem(LOCAL_GUEST_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new Error(
        `API trả về HTTP ${res.status}. Hãy chạy qua Cloudflare Pages / wrangler pages dev để kích hoạt /api/* Functions.`
      );
    }
    throw new Error(
      'Endpoint /api/* chưa trả về JSON (có thể đang chạy Vite thuần không có Cloudflare Pages Functions).'
    );
  }
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.message || data.error || `API lỗi HTTP ${res.status}`));
  }
  return data as T;
}

function authHeaders(sessionToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  return headers;
}

// ============================================================================
// 1. Auth Sync (POST & GET /api/auth/sync)
// ============================================================================
export async function syncAuthWithBackend(payload: {
  email: string;
  name: string;
  picture: string;
  accessToken?: string;
  invite_code?: string;
}): Promise<AuthSession> {
  const res = await fetch('/api/auth/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseApiResponse<AuthSession>(res);
  saveAuthSession(data);
  return data;
}

export async function refreshAuthSession(sessionToken: string): Promise<{
  user: BackendUser;
  workspace: BackendWorkspace | null;
  quotaStatus: QuotaStatus;
  needsOnboarding?: boolean;
}> {
  const res = await fetch('/api/auth/sync', {
    method: 'GET',
    headers: authHeaders(sessionToken),
  });
  return parseApiResponse(res);
}

// ============================================================================
// 2. Workspace Onboarding & Join Flow (GET & POST /api/workspaces/onboarding)
// ============================================================================
export async function searchWorkspacesForJoin(
  sessionToken: string,
  query: string
): Promise<{ workspaces: PublicWorkspaceSearchItem[] }> {
  const q = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  const res = await fetch(`/api/workspaces/onboarding${q}`, {
    method: 'GET',
    headers: authHeaders(sessionToken),
  });
  return parseApiResponse(res);
}

export interface OnboardingMutationResponse extends AuthSession {
  ok: boolean;
  message?: string;
  emailNotification?: {
    sent: boolean;
    skipped?: boolean;
    recipients: string[];
    reason?: string;
  };
}

export async function submitWorkspaceOnboarding(
  sessionToken: string,
  payload:
    | {
        action: 'create_workspace';
        name: string;
        domain?: string;
        package_id?: TokenPackageId;
      }
    | { action: 'join_by_code'; invite_code: string }
    | { action: 'request_join'; workspace_id: string }
    | { action: 'cancel_request' }
): Promise<OnboardingMutationResponse> {
  const endpoint =
    payload.action === 'create_workspace' ? '/api/workspaces' : '/api/workspaces/onboarding';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: authHeaders(sessionToken),
    body: JSON.stringify(payload),
  });
  const data = await parseApiResponse<OnboardingMutationResponse>(res);
  saveAuthSession({
    sessionToken: data.sessionToken,
    user: data.user,
    workspace: data.workspace,
    quotaStatus: data.quotaStatus,
    needsOnboarding: !data.user.workspace_id && data.user.role !== 'super_admin',
  });
  return data;
}

// ============================================================================
// 3. Workspace OpenRouter BYOK Key & Trial Top-up Request
// ============================================================================
export async function saveWorkspaceOpenRouterKey(
  sessionToken: string,
  apiKey: string
): Promise<{
  ok: boolean;
  user: BackendUser;
  workspace: BackendWorkspace;
  quotaStatus: QuotaStatus;
  message: string;
}> {
  const res = await fetch('/api/workspaces/openrouter-key', {
    method: 'POST',
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ action: 'save', api_key: apiKey }),
  });
  return parseApiResponse(res);
}

export async function removeWorkspaceOpenRouterKey(sessionToken: string): Promise<{
  ok: boolean;
  user: BackendUser;
  workspace: BackendWorkspace;
  quotaStatus: QuotaStatus;
  message: string;
}> {
  const res = await fetch('/api/workspaces/openrouter-key', {
    method: 'POST',
    headers: authHeaders(sessionToken),
    body: JSON.stringify({ action: 'remove' }),
  });
  return parseApiResponse(res);
}

export async function requestTokenTopup(
  sessionToken: string,
  payload: {
    package_id?: TokenPackageId;
    contact_phone?: string;
    note?: string;
  }
): Promise<{
  ok: boolean;
  message: string;
  emailNotification?: { sent: boolean; skipped?: boolean; reason?: string };
}> {
  const res = await fetch('/api/workspaces/topup-request', {
    method: 'POST',
    headers: authHeaders(sessionToken),
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res);
}

// ============================================================================
// 4. Super Admin Workspaces (GET & POST /api/super-admin/workspaces)
// ============================================================================
export interface SuperAdminWorkspacesResponse {
  workspaces: SuperAdminWorkspaceItem[];
  summary: SuperAdminSummary;
}

export async function fetchSuperAdminWorkspaces(
  sessionToken: string
): Promise<SuperAdminWorkspacesResponse> {
  const res = await fetch('/api/super-admin/workspaces', {
    method: 'GET',
    headers: authHeaders(sessionToken),
  });
  return parseApiResponse<SuperAdminWorkspacesResponse>(res);
}

export async function mutateSuperAdminWorkspace(
  sessionToken: string,
  payload:
    | {
        action: 'create';
        name: string;
        domain?: string;
        total_token_quota: number;
        admin_email?: string;
        admin_token_limit?: number;
      }
    | {
        action: 'approve_workspace';
        workspace_id: string;
      }
    | {
        action: 'reject_workspace';
        workspace_id: string;
      }
    | {
        action: 'toggle_lock';
        workspace_id: string;
        is_locked: boolean;
      }
    | {
        action: 'update_quota';
        workspace_id: string;
        total_token_quota: number;
        name?: string;
        domain?: string;
      }
    | {
        action: 'assign_admin';
        workspace_id: string;
        admin_email: string;
      }
): Promise<SuperAdminWorkspacesResponse> {
  const res = await fetch('/api/super-admin/workspaces', {
    method: 'POST',
    headers: authHeaders(sessionToken),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<SuperAdminWorkspacesResponse>(res);
}

// ============================================================================
// 5. Workspace Admin Members & Pending Approvals (GET & POST /api/workspace-admin/members)
// ============================================================================
export async function fetchWorkspaceAdminMembers(
  sessionToken: string,
  workspaceId?: string
): Promise<WorkspaceMembersResponse> {
  const query = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : '';
  const res = await fetch(`/api/workspace-admin/members${query}`, {
    method: 'GET',
    headers: authHeaders(sessionToken),
  });
  return parseApiResponse<WorkspaceMembersResponse>(res);
}

export async function mutateWorkspaceAdminMember(
  sessionToken: string,
  payload:
    | {
        action: 'regenerate_invite_code';
        workspace_id?: string;
      }
    | {
        action: 'approve_member';
        workspace_id?: string;
        member_id: string;
        token_limit: number;
        role?: 'workspace_admin' | 'member';
      }
    | {
        action: 'reject_member';
        workspace_id?: string;
        member_id: string;
      }
    | {
        action: 'invite';
        workspace_id?: string;
        email: string;
        name?: string;
        role: 'workspace_admin' | 'member';
        token_limit: number;
      }
    | {
        action: 'update_member';
        workspace_id?: string;
        member_id: string;
        role: 'workspace_admin' | 'member';
        token_limit: number;
      }
    | {
        action: 'remove_member';
        workspace_id?: string;
        member_id: string;
      }
): Promise<WorkspaceMembersResponse> {
  const res = await fetch('/api/workspace-admin/members', {
    method: 'POST',
    headers: authHeaders(sessionToken),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<WorkspaceMembersResponse>(res);
}

// ============================================================================
// 6. Chat Quota Check & Usage Tracking (Guest IP + Authenticated User)
// ============================================================================
export interface ChatQuotaCheckResult {
  allowed: boolean;
  isGuest: boolean;
  errorCode?: 'GUEST_LIMIT_EXCEEDED' | 'QUOTA_EXCEEDED' | 'WORKSPACE_INACTIVE' | string;
  message?: string;
  guestUsage?: GuestUsageState;
  user?: BackendUser;
  workspace?: BackendWorkspace | null;
  quotaStatus?: QuotaStatus;
  backendAvailable: boolean;
}

export async function checkChatQuotaFromApi(
  sessionToken?: string | null
): Promise<ChatQuotaCheckResult> {
  try {
    const res = await fetch('/api/chat/track-usage', {
      method: 'GET',
      headers: authHeaders(sessionToken),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        allowed: true,
        isGuest: !sessionToken,
        backendAvailable: false,
      };
    }

    const data = (await res.json()) as Record<string, unknown>;
    const isGuest = Boolean(data.isGuest ?? !sessionToken);

    if (isGuest) {
      const guestUsage: GuestUsageState = {
        tokens_used: Number(data.tokens_used ?? 0),
        limit: Number(data.limit ?? GUEST_DAILY_LIMIT),
        remaining: Number(data.remaining ?? Math.max(0, GUEST_DAILY_LIMIT - Number(data.tokens_used ?? 0))),
        last_reset_date: data.last_reset_date ? String(data.last_reset_date) : undefined,
      };
      saveLocalGuestFallback(guestUsage);

      if (res.status === 403 || data.error === 'GUEST_LIMIT_EXCEEDED') {
        return {
          allowed: false,
          isGuest: true,
          errorCode: 'GUEST_LIMIT_EXCEEDED',
          message: String(
            data.message ||
              'Bạn đã dùng hết 5.000 tokens dùng thử miễn phí hôm nay. Đăng nhập Google để nhận gói Token trải nghiệm lớn hơn (100.000 – 200.000 tokens miễn phí)!'
          ),
          guestUsage,
          backendAvailable: true,
        };
      }

      return {
        allowed: Boolean(data.allowed ?? true),
        isGuest: true,
        guestUsage,
        backendAvailable: true,
      };
    }

    const user = data.user as BackendUser | undefined;
    const workspace = (data.workspace as BackendWorkspace | null | undefined) ?? null;
    const quotaStatus: QuotaStatus = {
      allowed: Boolean(data.allowed),
      reason: data.message ? String(data.message) : data.reason ? String(data.reason) : undefined,
      userRemaining: Number(data.userRemaining ?? 0),
      workspaceRemaining: Number(data.workspaceRemaining ?? 0),
    };

    if (res.status === 403 || !quotaStatus.allowed) {
      return {
        allowed: false,
        isGuest: false,
        errorCode: String(data.error || 'QUOTA_EXCEEDED'),
        message: quotaStatus.reason || 'Hạn mức token đã hết.',
        user,
        workspace,
        quotaStatus,
        backendAvailable: true,
      };
    }

    return {
      allowed: true,
      isGuest: false,
      user,
      workspace,
      quotaStatus,
      backendAvailable: true,
    };
  } catch {
    return {
      allowed: true,
      isGuest: !sessionToken,
      backendAvailable: false,
    };
  }
}

export interface ChatUsageTrackResult {
  ok: boolean;
  isGuest: boolean;
  errorCode?: 'GUEST_LIMIT_EXCEEDED' | 'QUOTA_EXCEEDED' | string;
  guestUsage?: GuestUsageState;
  exceeded?: boolean;
  user?: BackendUser;
  workspace?: BackendWorkspace | null;
  quotaStatus?: QuotaStatus;
  backendAvailable: boolean;
}

export async function trackChatUsageToApi(
  sessionToken: string | null | undefined,
  payload: {
    prompt_tokens: number;
    completion_tokens: number;
    model: string;
    plugin_used?: string | null;
  }
): Promise<ChatUsageTrackResult> {
  try {
    const res = await fetch('/api/chat/track-usage', {
      method: 'POST',
      headers: authHeaders(sessionToken),
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, isGuest: !sessionToken, backendAvailable: false };
    }

    const data = (await res.json()) as Record<string, unknown>;
    const isGuest = Boolean(data.isGuest ?? !sessionToken);

    if (isGuest) {
      const guestUsage: GuestUsageState = {
        tokens_used: Number(data.tokens_used ?? 0),
        limit: Number(data.limit ?? GUEST_DAILY_LIMIT),
        remaining: Number(data.remaining ?? 0),
        last_reset_date: data.last_reset_date ? String(data.last_reset_date) : undefined,
      };
      saveLocalGuestFallback(guestUsage);
      return {
        ok: res.ok,
        isGuest: true,
        errorCode: data.error ? String(data.error) : undefined,
        guestUsage,
        exceeded: Boolean(data.exceeded) || guestUsage.tokens_used >= guestUsage.limit,
        backendAvailable: true,
      };
    }

    return {
      ok: res.ok,
      isGuest: false,
      errorCode: data.error ? String(data.error) : undefined,
      user: data.user as BackendUser | undefined,
      workspace: (data.workspace as BackendWorkspace | null | undefined) ?? null,
      quotaStatus: data.quotaStatus as QuotaStatus | undefined,
      backendAvailable: true,
    };
  } catch {
    return { ok: false, isGuest: !sessionToken, backendAvailable: false };
  }
}
