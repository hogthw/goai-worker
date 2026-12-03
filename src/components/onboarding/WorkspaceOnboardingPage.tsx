import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  LogOut,
  Moon,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Sun,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { AuthSession, PublicWorkspaceSearchItem } from '../../types';
import {
  refreshAuthSession,
  saveAuthSession,
  savePendingInviteCode,
  searchWorkspacesForJoin,
  submitWorkspaceOnboarding,
} from '../../services/backendApi';

interface WorkspaceOnboardingPageProps {
  authSession: AuthSession;
  initialInviteCode?: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSessionUpdated: (session: AuthSession) => void;
  onSignOut: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, desc?: string) => void;
}

export const WorkspaceOnboardingPage: React.FC<WorkspaceOnboardingPageProps> = ({
  authSession,
  initialInviteCode,
  theme,
  onToggleTheme,
  onSessionUpdated,
  onSignOut,
  onNotify,
}) => {
  // Choice A: Create new workspace (Instant Self-Service Active + 200,000 Free Tokens)
  const [companyName, setCompanyName] = useState('');
  const [creating, setCreating] = useState(false);

  // Choice B: Join existing workspace (by code or search by name)
  const [joinTab, setJoinTab] = useState<'code' | 'search'>('code');
  const [inviteCode, setInviteCode] = useState(initialInviteCode || '');
  const [joiningByCode, setJoiningByCode] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicWorkspaceSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [requestingWsId, setRequestingWsId] = useState<string | null>(null);

  // Pending state actions
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [canceling, setCanceling] = useState(false);

  const isWaitingWorkspaceAdmin =
    Boolean(authSession.user.workspace_id) && authSession.user.status === 'pending';
  const isWaitingSuperAdmin =
    Boolean(authSession.workspace) && authSession.workspace?.status === 'pending';

  // Fetch initial workspace list when user opens Search tab
  useEffect(() => {
    if (isWaitingWorkspaceAdmin || isWaitingSuperAdmin) return;
    if (joinTab !== 'search') return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchWorkspacesForJoin(authSession.sessionToken, searchQuery);
        if (!cancelled) setSearchResults(res.workspaces);
      } catch (err) {
        if (!cancelled) {
          onNotify(
            'error',
            'Không thể tìm Workspace',
            err instanceof Error ? err.message : undefined
          );
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    authSession.sessionToken,
    isWaitingSuperAdmin,
    isWaitingWorkspaceAdmin,
    joinTab,
    onNotify,
    searchQuery,
  ]);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (companyName.trim().length < 2) {
      onNotify('warning', 'Thiếu tên công ty / nhóm', 'Vui lòng nhập tối thiểu 2 ký tự.');
      return;
    }

    setCreating(true);
    try {
      const res = await submitWorkspaceOnboarding(authSession.sessionToken, {
        action: 'create_workspace',
        name: companyName.trim(),
      });
      onSessionUpdated({
        sessionToken: res.sessionToken,
        user: res.user,
        workspace: res.workspace,
        quotaStatus: res.quotaStatus,
        needsOnboarding: false,
      });
      onNotify(
        'success',
        'Khởi tạo Workspace thành công!',
        res.message || 'Workspace đã được kích hoạt ngay với 200.000 tokens trải nghiệm miễn phí.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Không thể tạo Workspace',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) {
      onNotify('warning', 'Thiếu Mã mời', 'Vui lòng nhập Mã mời do quản trị viên cung cấp.');
      return;
    }

    setJoiningByCode(true);
    try {
      const res = await submitWorkspaceOnboarding(authSession.sessionToken, {
        action: 'join_by_code',
        invite_code: inviteCode.trim().toUpperCase(),
      });
      savePendingInviteCode(null);
      onSessionUpdated({
        sessionToken: res.sessionToken,
        user: res.user,
        workspace: res.workspace,
        quotaStatus: res.quotaStatus,
        needsOnboarding: false,
      });
      onNotify('success', 'Gia nhập Workspace thành công', res.message);
    } catch (err) {
      onNotify(
        'error',
        'Mã mời không hợp lệ',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setJoiningByCode(false);
    }
  };

  const handleRequestJoin = async (ws: PublicWorkspaceSearchItem) => {
    setRequestingWsId(ws.id);
    try {
      const res = await submitWorkspaceOnboarding(authSession.sessionToken, {
        action: 'request_join',
        workspace_id: ws.id,
      });
      onSessionUpdated({
        sessionToken: res.sessionToken,
        user: res.user,
        workspace: res.workspace,
        quotaStatus: res.quotaStatus,
        needsOnboarding: false,
      });
      onNotify(
        'success',
        'Đã gửi yêu cầu gia nhập',
        res.message || `Yêu cầu tham gia "${ws.name}" đang chờ Workspace Admin duyệt.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Không thể gửi yêu cầu',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setRequestingWsId(null);
    }
  };

  const handleCheckApprovalStatus = async () => {
    setCheckingStatus(true);
    try {
      const fresh = await refreshAuthSession(authSession.sessionToken);
      const updated: AuthSession = {
        sessionToken: authSession.sessionToken,
        user: fresh.user,
        workspace: fresh.workspace,
        quotaStatus: fresh.quotaStatus,
        needsOnboarding: fresh.needsOnboarding,
      };
      saveAuthSession(updated);
      onSessionUpdated(updated);

      if (fresh.user.status === 'active' && fresh.workspace?.status === 'active') {
        onNotify('success', 'Đã được phê duyệt!', `Chào mừng bạn vào ${fresh.workspace.name}.`);
      } else if (!fresh.user.workspace_id) {
        onNotify(
          'info',
          'Yêu cầu đã được xử lý',
          'Bạn có thể chọn lại Workspace hoặc nhập Mã mời khác.'
        );
      } else {
        onNotify('info', 'Vẫn đang chờ duyệt', 'Quản trị viên chưa phê duyệt yêu cầu của bạn.');
      }
    } catch (err) {
      onNotify(
        'error',
        'Không thể kiểm tra trạng thái',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCancelRequest = async () => {
    setCanceling(true);
    try {
      const res = await submitWorkspaceOnboarding(authSession.sessionToken, {
        action: 'cancel_request',
      });
      onSessionUpdated({
        sessionToken: res.sessionToken,
        user: res.user,
        workspace: res.workspace,
        quotaStatus: res.quotaStatus,
        needsOnboarding: true,
      });
      onNotify('info', 'Đã hủy yêu cầu', res.message);
    } catch (err) {
      onNotify(
        'error',
        'Không thể hủy yêu cầu',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="h-16 px-4 sm:px-6 border-b border-slate-200/85 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
            G
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold truncate">GOAI WORKER</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Thiết lập Không gian làm việc
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
            {authSession.user.picture ? (
              <img
                src={authSession.user.picture}
                alt={authSession.user.name}
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                {authSession.user.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="text-xs font-medium truncate max-w-[180px]">
              {authSession.user.email}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            aria-label="Chuyển Dark/Light Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        {isWaitingWorkspaceAdmin || isWaitingSuperAdmin ? (
          /* Pending Approval Waiting Screen */
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-elevated p-6 sm:p-8 text-center space-y-5 animate-fade-in">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/70 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {isWaitingSuperAdmin
                  ? 'Trạng thái: Chờ Super Admin duyệt Workspace'
                  : 'Trạng thái: Chờ Workspace Admin duyệt tham gia'}
              </span>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {authSession.workspace?.name || 'Workspace của bạn'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {isWaitingSuperAdmin
                  ? 'Yêu cầu khởi tạo Workspace mới đã được ghi nhận trên hệ thống. Ngay khi Super Admin phê duyệt và cấp tổng hạn mức token, bạn sẽ có quyền quản trị đầy đủ.'
                  : 'Yêu cầu xin gia nhập của bạn đã được gửi kèm thông báo email tới Workspace Admin. Ngay khi được duyệt và cấp hạn mức token, bạn có thể bắt đầu sử dụng ngay.'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 text-left text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Tài khoản:</span>
                <span className="font-mono font-medium">{authSession.user.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Workspace:</span>
                <span className="font-semibold">{authSession.workspace?.name}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={checkingStatus}
                onClick={handleCheckApprovalStatus}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-55 shadow-sm transition-colors"
              >
                {checkingStatus ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>Kiểm tra lại trạng thái duyệt</span>
              </button>

              {isWaitingWorkspaceAdmin && (
                <button
                  type="button"
                  disabled={canceling}
                  onClick={handleCancelRequest}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-55 transition-colors"
                >
                  {canceling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>Hủy & Chọn Workspace khác</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Two-Choice Onboarding Screen */
          <div className="w-full max-w-4xl space-y-7 animate-fade-in">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Chào mừng {authSession.user.name}</span>
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Chọn cách bắt đầu với GOAI WORKER
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tài khoản của bạn chưa thuộc không gian làm việc nào. Hãy tạo Workspace mới cho công ty/nhóm hoặc tham gia một Workspace đã có sẵn.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              {/* Lựa chọn A: Tạo Workspace mới */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/70 border border-violet-200/80 dark:border-violet-800/70 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                      <PlusCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                        Lựa chọn A
                      </span>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Tạo Workspace mới
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        <strong>Khởi tạo tức thì — Tặng ngay 200.000 Tokens trải nghiệm miễn phí.</strong>
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleCreateWorkspace} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Tên công ty / nhóm <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="VD: Công ty Công nghệ Minh Anh"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>

                    <div className="p-3.5 rounded-xl bg-gradient-to-br from-violet-50/90 via-indigo-50/60 to-white dark:from-violet-950/40 dark:via-indigo-950/30 dark:to-slate-950 border border-violet-200/80 dark:border-violet-800/70 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-800 dark:text-violet-300">
                          <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                          <span>Gói trải nghiệm Self-Service miễn phí</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          Kích hoạt ngay
                        </span>
                      </div>
                      <ul className="space-y-1 text-[11.5px] text-slate-600 dark:text-slate-300">
                        <li className="flex items-center gap-1.5">
                          <Zap className="w-3 h-3 text-amber-500 shrink-0" />
                          <span>
                            Tặng sẵn <strong>200.000 Tokens miễn phí</strong> để dùng ngay với team
                          </span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <KeyRound className="w-3 h-3 text-violet-500 shrink-0" />
                          <span>
                            Hết gói tặng có thể gắn <strong>OpenRouter API Key riêng (BYOK)</strong> dùng không giới hạn
                          </span>
                        </li>
                      </ul>
                    </div>

                    <button
                      type="submit"
                      disabled={creating}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-55 shadow-sm transition-all"
                    >
                      {creating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Building2 className="w-4 h-4" />
                      )}
                      <span>Tạo Workspace mới ngay</span>
                    </button>
                  </form>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
                  Kích hoạt tự động 100% — bạn trở thành <strong>Workspace Admin</strong> và vào thẳng không gian Chat ngay lập tức.
                </div>
              </div>

              {/* Lựa chọn B: Tham gia Workspace có sẵn */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/90 dark:border-indigo-800/80 shadow-soft p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Lựa chọn B
                      </span>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Tham gia Workspace có sẵn
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Nhập <strong>Mã mời</strong> để vào ngay lập tức, hoặc <strong>tìm theo Tên Workspace</strong> để gửi yêu cầu chờ Workspace Admin duyệt.
                      </p>
                    </div>
                  </div>

                  {/* Mode Switcher: Invite Code vs Search Name */}
                  <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setJoinTab('code')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        joinTab === 'code'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Nhập Mã mời</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setJoinTab('search')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        joinTab === 'search'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Tìm theo Tên</span>
                    </button>
                  </div>

                  {joinTab === 'code' ? (
                    <form onSubmit={handleJoinByCode} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Mã mời (Invite Code)
                        </label>
                        <input
                          type="text"
                          required
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                          placeholder="VD: NVAI-8K4M2P"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <p className="text-[11px] text-slate-400 mt-1.5">
                          Nhập đúng mã mời sẽ tự động kích hoạt quyền thành viên (<code>active</code>) vào Workspace ngay mà không cần chờ duyệt.
                        </p>
                      </div>

                      <button
                        type="submit"
                        disabled={joiningByCode}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-55 shadow-sm transition-colors"
                      >
                        {joiningByCode ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ArrowRight className="w-4 h-4" />
                        )}
                        <span>Gia nhập ngay bằng Mã mời</span>
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Tìm kiếm tên công ty hoặc tên miền..."
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
                        {searching ? (
                          <div className="p-5 flex items-center justify-center gap-2 text-xs text-slate-400">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                            <span>Đang tìm kiếm Workspace...</span>
                          </div>
                        ) : searchResults.length === 0 ? (
                          <div className="p-5 text-center text-xs text-slate-400">
                            Không tìm thấy Workspace phù hợp.
                          </div>
                        ) : (
                          searchResults.map((ws) => (
                            <div
                              key={ws.id}
                              className="p-3 flex items-center justify-between gap-2.5 hover:bg-white dark:hover:bg-slate-900 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {ws.name}
                                </div>
                                <div className="text-[10.5px] text-slate-500 truncate">
                                  {ws.domain ? `${ws.domain} • ` : ''}
                                  {ws.member_count} thành viên
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={requestingWsId === ws.id}
                                onClick={() => handleRequestJoin(ws)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shrink-0 transition-colors"
                              >
                                {requestingWsId === ws.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Send className="w-3 h-3" />
                                )}
                                <span>Xin gia nhập</span>
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
                  Khi gửi yêu cầu tìm theo tên, hệ thống tự động gửi email thông báo cho <strong>Workspace Admin</strong> phê duyệt.
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Legal Footer */}
      <footer className="py-4 px-4 border-t border-slate-200/75 dark:border-slate-800/80 text-center text-[11.5px] text-slate-500 dark:text-slate-400">
        <div className="inline-flex items-center gap-3">
          <a
            href="/privacy"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline underline-offset-2 transition-colors"
          >
            Chính sách bảo mật
          </a>
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <a
            href="/terms"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline underline-offset-2 transition-colors"
          >
            Điều khoản dịch vụ
          </a>
        </div>
      </footer>
    </div>
  );
};
