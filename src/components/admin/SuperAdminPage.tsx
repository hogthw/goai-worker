import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Clock,
  Cpu,
  Loader2,
  Lock,
  LogIn,
  Moon,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Unlock,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AuthSession,
  SuperAdminSummary,
  SuperAdminWorkspaceItem,
} from '../../types';
import {
  fetchSuperAdminWorkspaces,
  mutateSuperAdminWorkspace,
} from '../../services/backendApi';

interface SuperAdminPageProps {
  authSession: AuthSession | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
  onNavigateWorkspace: () => void;
  onNavigateWorkspaceAdmin: (workspaceId?: string) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, desc?: string) => void;
}

export const SuperAdminPage: React.FC<SuperAdminPageProps> = ({
  authSession,
  theme,
  onToggleTheme,
  onGoogleSignIn,
  onNavigateWorkspace,
  onNavigateWorkspaceAdmin,
  onNotify,
}) => {
  const [workspaces, setWorkspaces] = useState<SuperAdminWorkspaceItem[]>([]);
  const [summary, setSummary] = useState<SuperAdminSummary | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'pending'>('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create workspace form state
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newQuota, setNewQuota] = useState('2000000');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [creating, setCreating] = useState(false);

  // Inline quota drafts & assign admin drafts
  const [quotaDrafts, setQuotaDrafts] = useState<Record<string, string>>({});
  const [adminDrafts, setAdminDrafts] = useState<Record<string, string>>({});

  const isSuperAdmin = authSession?.user.role === 'super_admin';

  const loadData = useCallback(async () => {
    if (!authSession?.sessionToken || !isSuperAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchSuperAdminWorkspaces(authSession.sessionToken);
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      const qMap: Record<string, string> = {};
      for (const ws of data.workspaces) {
        qMap[ws.id] = String(ws.total_token_quota);
      }
      setQuotaDrafts(qMap);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể tải danh sách Workspaces.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [authSession?.sessionToken, isSuperAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authSession?.sessionToken) return;
    const quota = Number(newQuota);
    if (!newName.trim() || Number.isNaN(quota) || quota < 0) {
      onNotify('warning', 'Thiếu thông tin', 'Vui lòng nhập tên Workspace và hạn mức token hợp lệ.');
      return;
    }

    setCreating(true);
    try {
      const data = await mutateSuperAdminWorkspace(authSession.sessionToken, {
        action: 'create',
        name: newName.trim(),
        domain: newDomain.trim(),
        total_token_quota: quota,
        admin_email: newAdminEmail.trim() || undefined,
      });
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      const qMap: Record<string, string> = {};
      for (const ws of data.workspaces) qMap[ws.id] = String(ws.total_token_quota);
      setQuotaDrafts(qMap);
      setNewName('');
      setNewDomain('');
      setNewQuota('2000000');
      setNewAdminEmail('');
      onNotify('success', 'Đã tạo Workspace mới', 'Dữ liệu đã được lưu trực tiếp vào Cloudflare D1.');
    } catch (err) {
      onNotify('error', 'Không thể tạo Workspace', err instanceof Error ? err.message : undefined);
    } finally {
      setCreating(false);
    }
  };

  const handleApproveWorkspace = async (ws: SuperAdminWorkspaceItem) => {
    if (!authSession?.sessionToken) return;
    setBusyId(ws.id);
    try {
      const data = await mutateSuperAdminWorkspace(authSession.sessionToken, {
        action: 'approve_workspace',
        workspace_id: ws.id,
      });
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      onNotify('success', `Đã duyệt Workspace "${ws.name}"`, 'Workspace đã chuyển sang trạng thái hoạt động.');
    } catch (err) {
      onNotify('error', 'Không thể duyệt Workspace', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectWorkspace = async (ws: SuperAdminWorkspaceItem) => {
    if (!authSession?.sessionToken) return;
    setBusyId(ws.id);
    try {
      const data = await mutateSuperAdminWorkspace(authSession.sessionToken, {
        action: 'reject_workspace',
        workspace_id: ws.id,
      });
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      onNotify('info', `Đã từ chối Workspace "${ws.name}"`, 'Người tạo đã được đưa về trạng thái chọn Workspace mới.');
    } catch (err) {
      onNotify('error', 'Không thể từ chối Workspace', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLock = async (ws: SuperAdminWorkspaceItem) => {
    if (!authSession?.sessionToken) return;
    setBusyId(ws.id);
    try {
      const nextLocked = !ws.is_locked;
      const data = await mutateSuperAdminWorkspace(authSession.sessionToken, {
        action: 'toggle_lock',
        workspace_id: ws.id,
        is_locked: nextLocked,
      });
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      onNotify(
        nextLocked ? 'warning' : 'success',
        nextLocked ? `Đã khóa ${ws.name}` : `Đã mở khóa ${ws.name}`
      );
    } catch (err) {
      onNotify('error', 'Lỗi cập nhật trạng thái', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveQuota = async (ws: SuperAdminWorkspaceItem) => {
    if (!authSession?.sessionToken) return;
    const nextQuota = Number(quotaDrafts[ws.id] ?? ws.total_token_quota);
    if (Number.isNaN(nextQuota) || nextQuota < 0) {
      onNotify('warning', 'Quota không hợp lệ', 'Vui lòng nhập số nguyên dương.');
      return;
    }

    setBusyId(ws.id);
    try {
      const data = await mutateSuperAdminWorkspace(authSession.sessionToken, {
        action: 'update_quota',
        workspace_id: ws.id,
        total_token_quota: nextQuota,
      });
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      onNotify(
        'success',
        'Đã cập nhật tổng hạn mức',
        `${ws.name}: ${nextQuota.toLocaleString()} tokens`
      );
    } catch (err) {
      onNotify('error', 'Lỗi cập nhật quota', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignAdmin = async (ws: SuperAdminWorkspaceItem) => {
    if (!authSession?.sessionToken) return;
    const email = (adminDrafts[ws.id] || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      onNotify('warning', 'Email không hợp lệ', 'Nhập email quản trị viên muốn gán cho Workspace.');
      return;
    }

    setBusyId(ws.id);
    try {
      const data = await mutateSuperAdminWorkspace(authSession.sessionToken, {
        action: 'assign_admin',
        workspace_id: ws.id,
        admin_email: email,
      });
      setWorkspaces(data.workspaces);
      setSummary(data.summary);
      setAdminDrafts((prev) => ({ ...prev, [ws.id]: '' }));
      onNotify('success', 'Đã gán Workspace Admin', `${email} → ${ws.name}`);
    } catch (err) {
      onNotify('error', 'Lỗi gán quản trị viên', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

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
            <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold truncate">
                Super Admin Console
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Cloudflare D1 • Quản trị toàn bộ Workspaces & Hạn mức Token
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <>
              <button
                type="button"
                onClick={() => onNavigateWorkspaceAdmin()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-indigo-500" />
                <span>Workspace Admin</span>
              </button>
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 disabled:opacity-50 transition-colors"
                title="Tải lại từ D1"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </>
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
        {/* Access Guard */}
        {!isSuperAdmin ? (
          <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Quyền truy cập Super Admin
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {authSession
                  ? `Tài khoản ${authSession.user.email} (${authSession.user.role}) không có quyền Super Admin. Chỉ hogthawne@gmail.com mới có thể quản trị toàn hệ thống.`
                  : 'Vui lòng đăng nhập bằng tài khoản Google Super Admin (hogthawne@gmail.com) để tiếp tục.'}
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
                  onClick={loadData}
                  className="px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 font-semibold shrink-0"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* KPI Overview Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tổng Workspaces</span>
                  <Building2 className="w-4 h-4 text-violet-500" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono">
                  {summary?.total_workspaces ?? workspaces.length}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {summary?.active_workspaces ?? 0} hoạt động
                  </span>{' '}
                  •{' '}
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    {summary?.pending_workspaces ?? 0} chờ duyệt
                  </span>{' '}
                  •{' '}
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    {summary?.locked_workspaces ?? 0} khóa
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tổng nhân sự</span>
                  <Users className="w-4 h-4 text-blue-500" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono">
                  {summary?.total_members ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Đồng bộ trực tiếp từ bảng <code className="font-mono">users</code>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tổng Token Quota</span>
                  <Cpu className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400">
                  {(summary?.total_quota ?? 0).toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Cấp phát trên toàn hệ thống
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tokens đã tiêu thụ</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="mt-2 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {(summary?.total_tokens_used ?? 0).toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Cộng dồn thời gian thực từ <code className="font-mono">usage_logs</code>
                </div>
              </div>
            </div>

            {/* Create Workspace Form */}
            <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft space-y-4">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-bold">Tạo Workspace doanh nghiệp mới</h2>
              </div>

              <form
                onSubmit={handleCreateWorkspace}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
              >
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Tên Workspace (VD: Acme Corp)"
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Tên miền (VD: ai.acme.vn)"
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="number"
                  min={0}
                  step={50000}
                  required
                  value={newQuota}
                  onChange={(e) => setNewQuota(e.target.value)}
                  placeholder="Total Token Quota"
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Email Workspace Admin (tùy chọn)"
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-55 transition-colors"
                >
                  {creating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>Tạo Workspace</span>
                </button>
              </form>
            </section>

            {/* Workspaces Tabs: All vs Pending */}
            {(() => {
              const pendingWorkspaces = workspaces.filter((w) => w.status === 'pending');
              const displayedWorkspaces =
                activeTab === 'pending' ? pendingWorkspaces : workspaces;

              return (
                <>
                  <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('all')}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        activeTab === 'all'
                          ? 'bg-violet-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Tất cả Workspaces ({workspaces.length})</span>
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
                      <span>Chờ duyệt (Pending)</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold ${
                          activeTab === 'pending'
                            ? 'bg-white/25 text-white'
                            : pendingWorkspaces.length > 0
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {pendingWorkspaces.length}
                      </span>
                    </button>
                  </div>

                  {/* Workspaces List */}
                  <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                      <h2 className="text-sm font-bold">
                        {activeTab === 'pending'
                          ? `Workspaces chờ duyệt (${displayedWorkspaces.length})`
                          : `Danh sách Workspaces (${displayedWorkspaces.length})`}
                      </h2>
                      {loading && <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />}
                    </div>

                    <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {displayedWorkspaces.map((ws) => {
                        const usedPct =
                          ws.total_token_quota > 0
                            ? Math.min(100, Math.round((ws.tokens_used / ws.total_token_quota) * 100))
                            : 0;
                        const isBusy = busyId === ws.id;

                        return (
                          <div
                            key={ws.id}
                            className="p-5 flex flex-col gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-950/40 transition-colors"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                                    {ws.name}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                      ws.status === 'pending'
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                        : ws.is_locked
                                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                    }`}
                                  >
                                    {ws.status === 'pending'
                                      ? 'Chờ duyệt (Pending)'
                                      : ws.is_locked
                                      ? 'Đã khóa'
                                      : 'Đang hoạt động'}
                                  </span>
                                  {ws.invite_code && (
                                    <span className="px-1.5 py-0.5 rounded text-[10.5px] font-mono bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                                      Code: {ws.invite_code}
                                    </span>
                                  )}
                                  {ws.slug && (
                                    <span className="text-[11px] font-mono text-slate-400">
                                      /{ws.slug}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                  {ws.domain && <span className="font-mono">{ws.domain}</span>}
                                  <span>{ws.member_count} nhân sự</span>
                                  {ws.admin_emails.length > 0 && (
                                    <span>Admin: {ws.admin_emails.join(', ')}</span>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {ws.status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleApproveWorkspace(ws)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                                    >
                                      {isBusy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Check className="w-3.5 h-3.5" />
                                      )}
                                      <span>Duyệt</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleRejectWorkspace(ws)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Từ chối</span>
                                    </button>
                                  </>
                                )}

                                <button
                                  type="button"
                                  onClick={() => onNavigateWorkspaceAdmin(ws.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Users className="w-3.5 h-3.5 text-indigo-500" />
                                  <span>Nhân sự</span>
                                </button>

                                {ws.status !== 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleToggleLock(ws)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
                                      ws.is_locked
                                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                                        : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : ws.is_locked ? (
                                      <Unlock className="w-3.5 h-3.5" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5" />
                                    )}
                                    <span>{ws.is_locked ? 'Mở khóa' : 'Khóa Workspace'}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Quota Usage Bar + Controls */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-slate-500">Tiêu thụ / Tổng Quota</span>
                                  <span className="font-mono font-semibold">
                                    {ws.tokens_used.toLocaleString()} /{' '}
                                    {ws.total_token_quota.toLocaleString()} ({usedPct}%)
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      usedPct >= 90
                                        ? 'bg-rose-500'
                                        : usedPct >= 70
                                        ? 'bg-amber-500'
                                        : 'bg-indigo-600'
                                    }`}
                                    style={{ width: `${usedPct}%` }}
                                  />
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  Đã phân bổ cho nhân sự:{' '}
                                  <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                                    {ws.allocated_tokens.toLocaleString()} tokens
                                  </span>
                                </div>
                              </div>

                              {/* Adjust total_token_quota */}
                              <div className="flex items-center gap-2">
                                <div className="flex-1">
                                  <label className="block text-[10.5px] font-medium text-slate-500 mb-1">
                                    Điều chỉnh total_token_quota
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step={50000}
                                    value={quotaDrafts[ws.id] ?? String(ws.total_token_quota)}
                                    onChange={(e) =>
                                      setQuotaDrafts((prev) => ({
                                        ...prev,
                                        [ws.id]: e.target.value,
                                      }))
                                    }
                                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSaveQuota(ws)}
                                  className="mt-4 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Lưu Quota</span>
                                </button>
                              </div>

                              {/* Assign Workspace Admin */}
                              <div className="flex items-center gap-2">
                                <div className="flex-1">
                                  <label className="block text-[10.5px] font-medium text-slate-500 mb-1">
                                    Gán Workspace Admin (Email)
                                  </label>
                                  <input
                                    type="email"
                                    value={adminDrafts[ws.id] || ''}
                                    onChange={(e) =>
                                      setAdminDrafts((prev) => ({
                                        ...prev,
                                        [ws.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="admin@company.com"
                                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleAssignAdmin(ws)}
                                  className="mt-4 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-50 shrink-0"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>Gán</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {!loading && displayedWorkspaces.length === 0 && (
                        <div className="p-8 text-center text-xs text-slate-400">
                          {activeTab === 'pending'
                            ? 'Hiện không có Workspace nào đang chờ duyệt.'
                            : 'Chưa có Workspace nào trong Cloudflare D1.'}
                        </div>
                      )}
                    </div>
                  </section>
                </>
              );
            })()}
          </>
        )}
      </main>
    </div>
  );
};
