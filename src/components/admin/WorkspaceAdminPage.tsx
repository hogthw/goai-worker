import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  KeyRound,
  Link2,
  Loader2,
  LogIn,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AuthSession,
  BackendUser,
  BackendWorkspace,
  QuotaStatus,
  WorkspaceMembersResponse,
} from '../../types';
import {
  fetchWorkspaceAdminMembers,
  GUEST_DAILY_LIMIT,
  mutateWorkspaceAdminMember,
} from '../../services/backendApi';
import { QuotaUpgradeModal } from '../workspace/QuotaUpgradeModal';

interface WorkspaceAdminPageProps {
  authSession: AuthSession | null;
  targetWorkspaceId?: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
  onUpdateAuthState?: (patch: {
    user: BackendUser;
    workspace: BackendWorkspace | null;
    quotaStatus: QuotaStatus;
  }) => void;
  onNavigateWorkspace: () => void;
  onNavigateSuperAdmin: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, desc?: string) => void;
}

export const WorkspaceAdminPage: React.FC<WorkspaceAdminPageProps> = ({
  authSession,
  targetWorkspaceId,
  theme,
  onToggleTheme,
  onGoogleSignIn,
  onUpdateAuthState,
  onNavigateWorkspace,
  onNavigateSuperAdmin,
  onNotify,
}) => {
  const [data, setData] = useState<WorkspaceMembersResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'pending'>('active');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [regeneratingCode, setRegeneratingCode] = useState(false);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);
  const [topupModalOpen, setTopupModalOpen] = useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'workspace_admin'>('member');
  const [inviteLimit, setInviteLimit] = useState('50000');
  const [inviting, setInviting] = useState(false);

  // Inline active member edits
  const [roleDrafts, setRoleDrafts] = useState<Record<string, 'member' | 'workspace_admin'>>({});
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({});

  // Pending approval drafts (token_limit & role per pending user)
  const [pendingLimitDrafts, setPendingLimitDrafts] = useState<Record<string, string>>({});
  const [pendingRoleDrafts, setPendingRoleDrafts] = useState<
    Record<string, 'member' | 'workspace_admin'>
  >({});

  const canAccess =
    authSession?.user.role === 'workspace_admin' ||
    authSession?.user.role === 'super_admin';

  const syncDrafts = (payload: WorkspaceMembersResponse) => {
    const rMap: Record<string, 'member' | 'workspace_admin'> = {};
    const lMap: Record<string, string> = {};
    for (const m of payload.members) {
      rMap[m.id] = m.role === 'workspace_admin' ? 'workspace_admin' : 'member';
      lMap[m.id] = String(m.token_limit);
    }
    setRoleDrafts(rMap);
    setLimitDrafts(lMap);

    const pLim: Record<string, string> = {};
    const pRole: Record<string, 'member' | 'workspace_admin'> = {};
    const suggestedLimit = Math.min(50_000, payload.remaining_allocatable_tokens);
    for (const pm of payload.pending_members || []) {
      pLim[pm.id] = String(pm.token_limit > 0 ? pm.token_limit : suggestedLimit);
      pRole[pm.id] = 'member';
    }
    setPendingLimitDrafts(pLim);
    setPendingRoleDrafts(pRole);
  };

  const loadMembers = useCallback(async () => {
    if (!authSession?.sessionToken || !canAccess) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchWorkspaceAdminMembers(
        authSession.sessionToken,
        authSession.user.role === 'super_admin' ? targetWorkspaceId : undefined
      );
      setData(res);
      syncDrafts(res);
      if ((res.pending_members?.length || 0) > 0) {
        // Keep current tab unless user explicitly switched
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải danh sách nhân sự.');
    } finally {
      setLoading(false);
    }
  }, [authSession?.sessionToken, authSession?.user.role, canAccess, targetWorkspaceId]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const ws = data?.workspace;
  const inviteLink = ws?.invite_code
    ? `${window.location.origin}/workspace?invite=${encodeURIComponent(ws.invite_code)}`
    : '';

  const handleCopy = async (field: 'code' | 'link', text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
      onNotify(
        'success',
        field === 'code' ? 'Đã sao chép Mã mời' : 'Đã sao chép Link mời tự động'
      );
    } catch {
      onNotify('warning', 'Không thể sao chép tự động');
    }
  };

  const handleRegenerateInviteCode = async () => {
    if (!authSession?.sessionToken || !ws) return;
    setRegeneratingCode(true);
    try {
      const updated = await mutateWorkspaceAdminMember(authSession.sessionToken, {
        action: 'regenerate_invite_code',
        workspace_id: authSession.user.role === 'super_admin' ? ws.id : undefined,
      });
      setData(updated);
      syncDrafts(updated);
      onNotify(
        'success',
        'Đã đổi Mã mời mới',
        `Mã cũ không còn hiệu lực. Mã mới: ${updated.workspace.invite_code}`
      );
    } catch (err) {
      onNotify(
        'error',
        'Không thể đổi Mã mời',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setRegeneratingCode(false);
    }
  };

  const handleApprovePending = async (member: BackendUser) => {
    if (!authSession?.sessionToken || !data) return;
    const limit = Number(pendingLimitDrafts[member.id] ?? 0);
    const role = pendingRoleDrafts[member.id] || 'member';

    if (Number.isNaN(limit) || limit < 0) {
      onNotify('warning', 'Hạn mức không hợp lệ', 'Vui lòng nhập số token_limit hợp lệ.');
      return;
    }

    if (limit > data.remaining_allocatable_tokens) {
      onNotify(
        'warning',
        'Vượt quá hạn mức Workspace',
        `Hạn mức còn lại có thể chia chỉ còn ${data.remaining_allocatable_tokens.toLocaleString()} tokens.`
      );
      return;
    }

    setBusyId(member.id);
    try {
      const updated = await mutateWorkspaceAdminMember(authSession.sessionToken, {
        action: 'approve_member',
        workspace_id: authSession.user.role === 'super_admin' ? data.workspace.id : undefined,
        member_id: member.id,
        token_limit: limit,
        role,
      });
      setData(updated);
      syncDrafts(updated);
      onNotify(
        'success',
        `Đã duyệt ${member.name}`,
        `${member.email} đã kích hoạt (active) với hạn mức ${limit.toLocaleString()} tokens.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Không thể duyệt thành viên',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectPending = async (member: BackendUser) => {
    if (!authSession?.sessionToken || !data) return;
    setBusyId(member.id);
    try {
      const updated = await mutateWorkspaceAdminMember(authSession.sessionToken, {
        action: 'reject_member',
        workspace_id: authSession.user.role === 'super_admin' ? data.workspace.id : undefined,
        member_id: member.id,
      });
      setData(updated);
      syncDrafts(updated);
      onNotify('info', 'Đã từ chối yêu cầu tham gia', member.email);
    } catch (err) {
      onNotify(
        'error',
        'Không thể từ chối yêu cầu',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authSession?.sessionToken || !data) return;
    const limit = Number(inviteLimit);
    if (!inviteEmail.trim().includes('@') || Number.isNaN(limit) || limit < 0) {
      onNotify('warning', 'Thông tin chưa hợp lệ', 'Kiểm tra lại email và hạn mức token.');
      return;
    }

    if (limit > data.remaining_allocatable_tokens) {
      onNotify(
        'warning',
        'Vượt quá hạn mức Workspace',
        `Hạn mức còn lại có thể chia chỉ còn ${data.remaining_allocatable_tokens.toLocaleString()} tokens.`
      );
      return;
    }

    setInviting(true);
    try {
      const updated = await mutateWorkspaceAdminMember(authSession.sessionToken, {
        action: 'invite',
        workspace_id: authSession.user.role === 'super_admin' ? data.workspace.id : undefined,
        email: inviteEmail.trim(),
        name: inviteName.trim() || undefined,
        role: inviteRole,
        token_limit: limit,
      });
      setData(updated);
      syncDrafts(updated);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('member');
      setInviteLimit(String(Math.min(50_000, updated.remaining_allocatable_tokens)));
      onNotify('success', 'Đã mời thành viên mới', `${inviteEmail.trim()} đã được thêm vào Workspace.`);
    } catch (err) {
      onNotify('error', 'Không thể mời thành viên', err instanceof Error ? err.message : undefined);
    } finally {
      setInviting(false);
    }
  };

  const handleUpdateMember = async (member: BackendUser) => {
    if (!authSession?.sessionToken || !data) return;
    const nextRole = roleDrafts[member.id] || 'member';
    const nextLimit = Number(limitDrafts[member.id] ?? member.token_limit);
    if (Number.isNaN(nextLimit) || nextLimit < 0) {
      onNotify('warning', 'Hạn mức không hợp lệ', 'Vui lòng nhập số token hợp lệ.');
      return;
    }

    setBusyId(member.id);
    try {
      const updated = await mutateWorkspaceAdminMember(authSession.sessionToken, {
        action: 'update_member',
        workspace_id: authSession.user.role === 'super_admin' ? data.workspace.id : undefined,
        member_id: member.id,
        role: nextRole,
        token_limit: nextLimit,
      });
      setData(updated);
      syncDrafts(updated);
      onNotify(
        'success',
        'Đã cập nhật nhân sự',
        `${member.email}: ${nextLimit.toLocaleString()} tokens`
      );
    } catch (err) {
      onNotify('error', 'Không thể cập nhật nhân sự', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (member: BackendUser) => {
    if (!authSession?.sessionToken || !data) return;
    setBusyId(member.id);
    try {
      const updated = await mutateWorkspaceAdminMember(authSession.sessionToken, {
        action: 'remove_member',
        workspace_id: authSession.user.role === 'super_admin' ? data.workspace.id : undefined,
        member_id: member.id,
      });
      setData(updated);
      syncDrafts(updated);
      onNotify('info', 'Đã xóa nhân sự khỏi Workspace', member.email);
    } catch (err) {
      onNotify('error', 'Không thể xóa nhân sự', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const allocatedPct =
    ws && ws.total_token_quota > 0
      ? Math.min(100, Math.round(((data?.allocated_tokens || 0) / ws.total_token_quota) * 100))
      : 0;
  const pendingCount = data?.pending_members?.length || 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200/85 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onNavigateWorkspace}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Chat</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold truncate">
                Workspace Admin {ws ? `— ${ws.name}` : ''}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Cloudflare D1 • Quản lý nhân sự, Mã mời & Duyệt yêu cầu gia nhập
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canAccess && (
            <button
              type="button"
              onClick={() => setTopupModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                ws?.has_custom_openrouter_key
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
                  : 'bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800 text-violet-800 dark:text-violet-300 hover:bg-violet-100'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {ws?.has_custom_openrouter_key
                  ? 'BYOK đang bật (∞)'
                  : 'Gắn API Key riêng (Không giới hạn)'}
              </span>
            </button>
          )}
          {authSession?.user.role === 'super_admin' && (
            <button
              type="button"
              onClick={onNavigateSuperAdmin}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 hover:bg-violet-100 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Super Admin</span>
            </button>
          )}
          {canAccess && (
            <button
              type="button"
              onClick={loadMembers}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 disabled:opacity-50 transition-colors"
              title="Tải lại từ D1"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            aria-label="Chuyển Dark/Light Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!canAccess ? (
          <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Quyền truy cập Workspace Admin
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {authSession
                  ? `Tài khoản ${authSession.user.email} hiện có vai trò "${authSession.user.role}". Vui lòng liên hệ quản trị viên để được cấp quyền Workspace Admin.`
                  : 'Vui lòng đăng nhập Google bằng tài khoản Workspace Admin để quản lý thành viên.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập Google</span>
              </button>
              <button
                type="button"
                onClick={onNavigateWorkspace}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Về không gian chat
              </button>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-3 text-[11px] text-slate-400">
              <a href="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
                Chính sách bảo mật
              </a>
              <span>•</span>
              <a href="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
                Điều khoản dịch vụ
              </a>
            </div>
          </div>
        ) : (
          <>
            {errorMsg && (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={loadMembers}
                  className="px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 font-semibold shrink-0"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* Self-Service Free Quota & BYOK Banner */}
            {ws && (
              <section
                className={`p-4 rounded-2xl border shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  ws.has_custom_openrouter_key
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/90 dark:border-emerald-800/70'
                    : 'bg-white dark:bg-slate-900 border-slate-200/85 dark:border-slate-800'
                }`}
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {ws.has_custom_openrouter_key
                        ? 'Đã kích hoạt OpenRouter API Key riêng (BYOK — Không giới hạn)'
                        : `Gói Token miễn phí: Đã dùng ${ws.tokens_used.toLocaleString('vi-VN')} / ${ws.total_token_quota.toLocaleString('vi-VN')} tokens`}
                    </span>
                    {ws.has_custom_openrouter_key && ws.custom_openrouter_key_masked && (
                      <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-950 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {ws.custom_openrouter_key_masked}
                      </span>
                    )}
                  </div>
                  {!ws.has_custom_openrouter_key && (
                    <div className="max-w-md h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          ws.tokens_used >= ws.total_token_quota
                            ? 'bg-rose-500'
                            : ws.tokens_used / Math.max(1, ws.total_token_quota) >= 0.75
                            ? 'bg-amber-500'
                            : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((ws.tokens_used / Math.max(1, ws.total_token_quota)) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setTopupModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 shadow-sm shrink-0 transition-all"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {ws.has_custom_openrouter_key
                      ? 'Quản lý API Key (BYOK)'
                      : 'Gắn API Key riêng (Không giới hạn)'}
                  </span>
                </button>
              </section>
            )}

            {/* KPI Quota Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Hạn mức Workspace</span>
                  <Cpu className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400">
                  {(ws?.total_token_quota ?? 0).toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Trạng thái:{' '}
                  <span
                    className={
                      ws?.is_locked
                        ? 'text-rose-600 font-semibold'
                        : ws?.status === 'pending'
                        ? 'text-amber-600 font-semibold'
                        : 'text-emerald-600 font-semibold'
                    }
                  >
                    {ws?.is_locked
                      ? 'Đã khóa'
                      : ws?.status === 'pending'
                      ? 'Chờ duyệt'
                      : 'Đang hoạt động'}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Đã phân bổ nhân sự</span>
                  <Users className="w-4 h-4 text-blue-500" />
                </div>
                <div className="mt-2 text-xl sm:text-2xl font-bold font-mono">
                  {(data?.allocated_tokens ?? 0).toLocaleString()}
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      allocatedPct >= 95 ? 'bg-amber-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${allocatedPct}%` }}
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Còn lại có thể chia</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {(data?.remaining_allocatable_tokens ?? 0).toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Không được vượt tổng quota
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Chờ duyệt tham gia</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <div className="mt-2 text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
                  {pendingCount}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {data?.members.length ?? 0} thành viên đang hoạt động
                </div>
              </div>
            </div>

            {/* Invite Code & Auto-Join Invite Link Section */}
            {ws && (
              <section className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/80 via-white to-blue-50/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-blue-950/30 border border-indigo-200/85 dark:border-indigo-800/70 shadow-soft space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Mã mời & Link mời tự động gia nhập Workspace
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Nhân viên mới có Mã mời hoặc bấm vào Link mời sẽ tự động vào thẳng Workspace với vai trò <code className="font-mono">member</code> (không cần chờ duyệt).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={regeneratingCode}
                    onClick={handleRegenerateInviteCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 disabled:opacity-50 transition-colors shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${regeneratingCode ? 'animate-spin' : ''}`} />
                    <span>Đổi mã mới</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  {/* Invite Code */}
                  <div className="lg:col-span-4 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Mã mời (Invite Code)
                      </div>
                      <div className="font-mono text-sm font-bold tracking-wider text-indigo-600 dark:text-indigo-400 truncate">
                        {ws.invite_code || '---'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('code', ws.invite_code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors shrink-0"
                    >
                      {copiedField === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>

                  {/* Auto-join Invite Link */}
                  <div className="lg:col-span-8 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Link2 className="w-3 h-3" />
                        <span>Link mời trực tiếp</span>
                      </div>
                      <div className="font-mono text-xs text-slate-700 dark:text-slate-300 truncate">
                        {inviteLink}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('link', inviteLink)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shrink-0"
                    >
                      {copiedField === 'link' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy Link</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Tabs Switcher: Active Members vs Pending Join Requests */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('active')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'active'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Thành viên hiện tại ({data?.members.length ?? 0})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pending')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'pending'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Yêu cầu tham gia (Pending)</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold ${
                    activeTab === 'pending'
                      ? 'bg-white/25 text-white'
                      : pendingCount > 0
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {pendingCount}
                </span>
              </button>
            </div>

            {activeTab === 'pending' ? (
              /* TAB 2: Pending Join Requests */
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold">
                      Yêu cầu xin gia nhập đang chờ duyệt ({pendingCount})
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cấp hạn mức <code className="font-mono">token_limit</code> rồi nhấn Duyệt để kích hoạt tài khoản (<code className="font-mono">status = active</code>).
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    Còn có thể cấp: {(data?.remaining_allocatable_tokens ?? 0).toLocaleString()} tokens
                  </span>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {(data?.pending_members || []).map((member) => {
                    const isBusy = busyId === member.id;
                    return (
                      <div
                        key={member.id}
                        className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-amber-50/40 dark:hover:bg-amber-950/15 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {member.picture ? (
                            <img
                              src={member.picture}
                              alt={member.name}
                              className="w-10 h-10 rounded-full object-cover border border-amber-200 dark:border-amber-800 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-bold text-xs flex items-center justify-center shrink-0">
                              {(member.name || member.email).slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {member.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                Pending
                              </span>
                            </div>
                            <div className="text-xs font-mono text-slate-500 truncate">
                              {member.email}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            disabled={isBusy}
                            value={pendingRoleDrafts[member.id] || 'member'}
                            onChange={(e) =>
                              setPendingRoleDrafts((prev) => ({
                                ...prev,
                                [member.id]: e.target.value as 'member' | 'workspace_admin',
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                          >
                            <option value="member">Member</option>
                            <option value="workspace_admin">Workspace Admin</option>
                          </select>

                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500">Token limit:</span>
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              disabled={isBusy}
                              value={pendingLimitDrafts[member.id] ?? '100000'}
                              onChange={(e) =>
                                setPendingLimitDrafts((prev) => ({
                                  ...prev,
                                  [member.id]: e.target.value,
                                }))
                              }
                              className="w-32 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApprovePending(member)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>Duyệt</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRejectPending(member)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Từ chối</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {!loading && pendingCount === 0 && (
                    <div className="p-10 text-center space-y-2">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500/70 mx-auto" />
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Không có yêu cầu gia nhập nào đang chờ duyệt
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Khi nhân viên tìm tên Workspace và gửi yêu cầu tham gia, yêu cầu sẽ xuất hiện tại đây và tự động gửi email thông báo tới Workspace Admin.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              /* TAB 1: Active Members + Invite Form */
              <>
                {/* Invite Member Form */}
                <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-indigo-500" />
                      <h2 className="text-sm font-bold">Mời thành viên mới qua Email & Cấp hạn mức</h2>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      Còn trống: {(data?.remaining_allocatable_tokens ?? 0).toLocaleString()} tokens
                    </span>
                  </div>

                  <form
                    onSubmit={handleInvite}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
                  >
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="Email nhân sự (VD: an@company.vn)"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <input
                      type="text"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="Tên hiển thị (tùy chọn)"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) =>
                        setInviteRole(e.target.value as 'member' | 'workspace_admin')
                      }
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="member">Member (Nhân sự)</option>
                      <option value="workspace_admin">Workspace Admin</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      required
                      value={inviteLimit}
                      onChange={(e) => setInviteLimit(e.target.value)}
                      placeholder="Hạn mức token_limit"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={inviting || Boolean(ws?.is_locked)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                      {inviting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      <span>Mời thành viên</span>
                    </button>
                  </form>
                </section>

                {/* Active Members Table */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-bold">
                      Nhân sự đang hoạt động ({data?.members.length ?? 0})
                    </h2>
                    {loading && <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />}
                  </div>

                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {(data?.members || []).map((member) => {
                      const isBusy = busyId === member.id;
                      const isSelf = member.id === authSession?.user.id;
                      const isSuperTarget = member.role === 'super_admin';
                      const usedPct =
                        member.token_limit > 0
                          ? Math.min(100, Math.round((member.tokens_used / member.token_limit) * 100))
                          : 0;

                      return (
                        <div
                          key={member.id}
                          className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-950/40 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            {member.picture ? (
                              <img
                                src={member.picture}
                                alt={member.name}
                                className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                                {(member.name || member.email).slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {member.name}
                                </span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                                    Bạn
                                  </span>
                                )}
                                {isSuperTarget && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                                    Super Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-mono text-slate-500 truncate">
                                {member.email}
                              </div>
                              <div className="max-w-xs space-y-1 pt-0.5">
                                <div className="flex justify-between text-[11px] font-mono text-slate-500">
                                  <span>Đã dùng: {member.tokens_used.toLocaleString()}</span>
                                  <span>{usedPct}%</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      usedPct >= 90
                                        ? 'bg-rose-500'
                                        : usedPct >= 70
                                        ? 'bg-amber-500'
                                        : 'bg-indigo-600'
                                    }`}
                                    style={{ width: `${usedPct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              disabled={isBusy || isSuperTarget}
                              value={
                                isSuperTarget
                                  ? 'workspace_admin'
                                  : roleDrafts[member.id] || 'member'
                              }
                              onChange={(e) =>
                                setRoleDrafts((prev) => ({
                                  ...prev,
                                  [member.id]: e.target.value as 'member' | 'workspace_admin',
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs disabled:opacity-50"
                            >
                              <option value="member">Member</option>
                              <option value="workspace_admin">Workspace Admin</option>
                            </select>

                            <input
                              type="number"
                              min={0}
                              step={10000}
                              disabled={isBusy}
                              value={limitDrafts[member.id] ?? String(member.token_limit)}
                              onChange={(e) =>
                                setLimitDrafts((prev) => ({
                                  ...prev,
                                  [member.id]: e.target.value,
                                }))
                              }
                              className="w-32 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              title="Hạn mức token_limit"
                            />

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateMember(member)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Lưu</span>
                            </button>

                            {!isSelf && !isSuperTarget && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRemoveMember(member)}
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-50 transition-colors"
                                title="Xóa thành viên khỏi Workspace"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {!loading && (!data || data.members.length === 0) && (
                      <div className="p-8 text-center text-xs text-slate-400">
                        Chưa có thành viên nào đang hoạt động trong Workspace này.
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      <QuotaUpgradeModal
        isOpen={topupModalOpen}
        mode="topup"
        onClose={() => setTopupModalOpen(false)}
        authSession={authSession}
        guestUsage={{ tokens_used: 0, limit: GUEST_DAILY_LIMIT, remaining: GUEST_DAILY_LIMIT }}
        onGoogleSignIn={onGoogleSignIn}
        onWorkspaceKeyUpdated={(patch) => {
          onUpdateAuthState?.(patch);
          void loadMembers();
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
