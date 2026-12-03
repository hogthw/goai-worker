import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AuthSession,
  BackendUser,
  BackendWorkspace,
  GuestUsageState,
  QuotaStatus,
} from '../../types';
import {
  removeWorkspaceOpenRouterKey,
  requestTokenTopup,
  saveWorkspaceOpenRouterKey,
} from '../../services/backendApi';

export type QuotaModalMode = 'guest_limit' | 'quota_exceeded' | 'topup';

interface QuotaUpgradeModalProps {
  isOpen: boolean;
  mode: QuotaModalMode;
  onClose: () => void;
  authSession: AuthSession | null;
  guestUsage: GuestUsageState;
  onGoogleSignIn: () => Promise<void>;
  onWorkspaceKeyUpdated?: (patch: {
    user: BackendUser;
    workspace: BackendWorkspace;
    quotaStatus: QuotaStatus;
  }) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, desc?: string) => void;
}

export const QuotaUpgradeModal: React.FC<QuotaUpgradeModalProps> = ({
  isOpen,
  mode,
  onClose,
  authSession,
  guestUsage,
  onGoogleSignIn,
  onWorkspaceKeyUpdated,
  onNotify,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [removingKey, setRemovingKey] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  // Secondary flow: request trial quota extension via GAS Webhook
  const [showTrialRequestForm, setShowTrialRequestForm] = useState(false);
  const [trialNote, setTrialNote] = useState('');
  const [sendingTrialReq, setSendingTrialReq] = useState(false);
  const [trialSentMsg, setTrialSentMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const isGuestMode = mode === 'guest_limit' || !authSession;
  const hasWorkspaceKey = Boolean(authSession?.workspace?.has_custom_openrouter_key);
  const maskedWorkspaceKey = authSession?.workspace?.custom_openrouter_key_masked || '';

  const handleSignInClick = async () => {
    setSigningIn(true);
    try {
      await onGoogleSignIn();
      onClose();
    } finally {
      setSigningIn(false);
    }
  };

  const handleSaveOpenRouterKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authSession?.sessionToken) return;
    const trimmed = apiKeyInput.trim();
    if (!trimmed.startsWith('sk-or-')) {
      onNotify(
        'warning',
        'Định dạng API Key chưa đúng',
        'OpenRouter API Key cần bắt đầu bằng sk-or-v1-...'
      );
      return;
    }

    setSavingKey(true);
    try {
      const res = await saveWorkspaceOpenRouterKey(authSession.sessionToken, trimmed);
      onWorkspaceKeyUpdated?.({
        user: res.user,
        workspace: res.workspace,
        quotaStatus: res.quotaStatus,
      });
      setApiKeyInput('');
      onNotify('success', 'Đã kích hoạt OpenRouter API Key riêng', res.message);
      onClose();
    } catch (err) {
      onNotify(
        'error',
        'Không thể lưu OpenRouter API Key',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSavingKey(false);
    }
  };

  const handleRemoveOpenRouterKey = async () => {
    if (!authSession?.sessionToken) return;
    setRemovingKey(true);
    try {
      const res = await removeWorkspaceOpenRouterKey(authSession.sessionToken);
      onWorkspaceKeyUpdated?.({
        user: res.user,
        workspace: res.workspace,
        quotaStatus: res.quotaStatus,
      });
      onNotify('info', 'Đã gỡ OpenRouter API Key riêng', res.message);
    } catch (err) {
      onNotify(
        'error',
        'Không thể gỡ Key',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setRemovingKey(false);
    }
  };

  const handleSendTrialRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authSession?.sessionToken) return;
    setSendingTrialReq(true);
    try {
      const res = await requestTokenTopup(authSession.sessionToken, {
        note: trialNote.trim() || undefined,
      });
      setTrialSentMsg(res.message);
      setTrialNote('');
      onNotify('success', 'Đã gửi yêu cầu tới Admin GOAI WORKER', res.message);
    } catch (err) {
      onNotify(
        'error',
        'Không thể gửi yêu cầu',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSendingTrialReq(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-elevated overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isGuestMode
                  ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/70'
                  : 'bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 border border-violet-200/80 dark:border-violet-800/70'
              }`}
            >
              {isGuestMode ? <Lock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                {isGuestMode
                  ? 'Đã hết hạn mức dùng thử hôm nay'
                  : 'Kết nối OpenRouter API Key riêng (Không giới hạn)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isGuestMode
                  ? `Khách vãng lai: ${guestUsage.tokens_used.toLocaleString()} / ${guestUsage.limit.toLocaleString()} tokens hôm nay`
                  : authSession?.workspace
                  ? `Workspace: ${authSession.workspace.name} • Dùng chung Key cho toàn bộ nhân sự`
                  : 'Kết nối Key OpenRouter của công ty để bỏ qua giới hạn quota'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {isGuestMode ? (
            /* Guest Limit Exceeded -> Invite Google Login */
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-indigo-50/60 dark:from-amber-950/30 dark:via-slate-900 dark:to-indigo-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-amber-800 dark:text-amber-300">
                    Giới hạn dùng thử theo IP trong ngày
                  </span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">
                    {guestUsage.tokens_used.toLocaleString()} / {guestUsage.limit.toLocaleString()} tokens
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 w-full" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                  Bạn đã sử dụng hết <strong>5.000 tokens</strong> dùng thử miễn phí trong ngày. Đăng nhập <strong>Google</strong> ngay để nhận gói Token trải nghiệm lớn hơn (<strong>100.000 – 200.000 tokens miễn phí</strong>), khởi tạo Workspace tức thì và kết nối OpenRouter API Key dùng không giới hạn.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 space-y-1">
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                  <div className="font-semibold">Tặng 200K Tokens</div>
                  <p className="text-[11px] text-slate-500">Tạo Workspace kích hoạt tức thì, nhận ngay gói miễn phí.</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 space-y-1">
                  <Zap className="w-4 h-4 text-violet-500" />
                  <div className="font-semibold">OpenRouter BYOK</div>
                  <p className="text-[11px] text-slate-500">Hết gói tặng gắn Key riêng dùng không giới hạn.</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 space-y-1">
                  <ShieldCheck className="w-4 h-4 text-indigo-500" />
                  <div className="font-semibold">Google Workspace</div>
                  <p className="text-[11px] text-slate-500">Calendar, Gmail, Drive, Docs & Sheets.</p>
                </div>
              </div>

              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignInClick}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 shadow-sm transition-all"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>Đăng nhập Google để nhận gói Token miễn phí</span>
              </button>

              <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
                Bằng việc đăng nhập, bạn đồng ý với{' '}
                <a
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Điều khoản dịch vụ
                </a>{' '}
                &amp;{' '}
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Chính sách bảo mật
                </a>
                .
              </p>
            </div>
          ) : (
            /* Logged-in BYOK OpenRouter API Key Modal */
            <div className="space-y-4">
              {mode === 'quota_exceeded' && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-900 dark:text-rose-200 leading-relaxed space-y-2">
                  <p className="font-semibold">
                    Bạn đã dùng hết gói Token miễn phí trải nghiệm. Hãy gắn OpenRouter API Key của riêng bạn (BYOK) để tiếp tục sử dụng không giới hạn.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href="https://openrouter.ai/keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/70 transition-colors"
                    >
                      <span>Tạo API Key tại openrouter.ai/keys</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://openrouter.ai/credits"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span>Nạp tiền OpenRouter</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}

              {!hasWorkspaceKey && authSession?.workspace && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/85 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Gói Token miễn phí của Workspace
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {authSession.workspace.tokens_used.toLocaleString('vi-VN')} /{' '}
                      {authSession.workspace.total_token_quota.toLocaleString('vi-VN')} tokens
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        authSession.workspace.tokens_used >= authSession.workspace.total_token_quota
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (authSession.workspace.tokens_used /
                              Math.max(1, authSession.workspace.total_token_quota)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {hasWorkspaceKey && (
                <div className="p-3.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        Workspace đã kích hoạt OpenRouter Key riêng (Không giới hạn)
                      </div>
                      <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 truncate">
                        Key hiện tại: {maskedWorkspaceKey || 'sk-or-v1-••••'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={removingKey}
                    onClick={handleRemoveOpenRouterKey}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:opacity-50 transition-colors shrink-0"
                  >
                    {removingKey ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    <span>Gỡ Key</span>
                  </button>
                </div>
              )}

              {/* 3-step concise OpenRouter guide */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/85 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Hướng dẫn nhanh 3 bước để dùng không giới hạn:
                </div>
                <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      Đăng nhập & nạp tiền trực tiếp tại{' '}
                      <a
                        href="https://openrouter.ai/credits"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        openrouter.ai
                        <ExternalLink className="w-3 h-3" />
                      </a>{' '}
                      (dùng nhóm Miễn phí 0đ không cần nạp, hoặc nạp từ $5 dùng GPT-4o / Claude / Gemini).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      Tạo API Key mới (bắt đầu bằng <code className="font-mono text-[11px] px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800">sk-or-v1-...</code>) tại{' '}
                      <a
                        href="https://openrouter.ai/keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        openrouter.ai/keys
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      .
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      Dán vào ô bên dưới và bấm <strong>Lưu & Kích hoạt</strong> — toàn bộ thành viên trong Workspace sẽ dùng chung Key này không giới hạn hạn mức hệ thống.
                    </span>
                  </li>
                </ol>
              </div>

              {/* OpenRouter Key Form */}
              <form onSubmit={handleSaveOpenRouterKey} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    OpenRouter API Key của Workspace
                  </label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      required
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="sk-or-v1-..."
                      autoComplete="off"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      aria-label="Hiện/Ẩn API Key"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingKey || !apiKeyInput.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-55 shadow-sm transition-all"
                >
                  {savingKey ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>{hasWorkspaceKey ? 'Cập nhật Key & Kích hoạt' : 'Lưu & Kích hoạt'}</span>
                </button>
              </form>

              {/* Secondary small link: Request trial quota from Admin GOAI WORKER */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                {trialSentMsg ? (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{trialSentMsg}</span>
                  </div>
                ) : !showTrialRequestForm ? (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setShowTrialRequestForm(true)}
                      className="text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 underline underline-offset-2 transition-colors"
                    >
                      Chưa có tài khoản OpenRouter? Gửi yêu cầu để Admin GOAI WORKER cấp thêm hạn mức dùng thử
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendTrialRequest}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2.5 animate-fade-in"
                  >
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Gửi yêu cầu cấp thêm hạn mức dùng thử tới Admin GOAI WORKER
                    </div>
                    <input
                      type="text"
                      value={trialNote}
                      onChange={(e) => setTrialNote(e.target.value)}
                      placeholder="Ghi chú thêm hoặc SĐT liên hệ (tùy chọn)..."
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowTrialRequestForm(false)}
                        className="px-3 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={sendingTrialReq}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                      >
                        {sendingTrialReq ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>Gửi yêu cầu</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
