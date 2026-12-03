import React, { useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  LogIn,
  LogOut,
  MessageSquare,
  Plug,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  AuthSession,
  Conversation,
  DomainConfig,
  GuestUsageState,
} from '../../types';
import { BrandLogo } from '../BrandLogo';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string;
  domainConfig: DomainConfig;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onBackToLanding: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onOpenPlugins: () => void;
  googlePluginConnected: boolean;
  googlePluginEnabled: boolean;
  authSession: AuthSession | null;
  guestUsage: GuestUsageState;
  onGoogleSignIn: () => Promise<void>;
  onOpenTopupModal: () => void;
  onSignOut: () => void;
  onNavigateSuperAdmin: () => void;
  onNavigateWorkspaceAdmin: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  domainConfig,
  isOpenMobile,
  onCloseMobile,
  onBackToLanding,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onOpenPlugins,
  googlePluginConnected,
  googlePluginEnabled,
  authSession,
  guestUsage,
  onGoogleSignIn,
  onOpenTopupModal,
  onSignOut,
  onNavigateSuperAdmin,
  onNavigateWorkspaceAdmin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[276px] bg-slate-50/95 dark:bg-slate-950 border-r border-slate-200/85 dark:border-slate-800/90 select-none">
      {/* Top Brand Header — Strict flex spacing so GOAI WORKER never overlaps Trang chủ */}
      <div className="h-14 px-3 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onBackToLanding}
          className="group flex items-center flex-1 min-w-0 overflow-hidden text-left focus:outline-none"
          title="GOAI WORKER — Quay lại Trang chủ"
        >
          <BrandLogo
            name="GOAI WORKER"
            accentTheme={domainConfig.accentTheme}
            size="sm"
          />
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onBackToLanding}
            className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            title="Quay lại Trang chủ"
          >
            <ArrowLeft className="w-3 h-3 shrink-0" />
            <span>Trang chủ</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0"
            aria-label="Đóng thanh bên"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Action: + Cuộc trò chuyện mới */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-sm transition-all active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span>Cuộc trò chuyện mới</span>
        </button>
      </div>

      {/* Scrollable Middle Area: Clean Chat History Only */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <div className="px-1.5 mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Lịch sử hội thoại ({conversations.length})
          </span>
        </div>

        {conversations.length > 3 && (
          <div className="relative mb-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm hội thoại..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        )}

        <div className="space-y-1">
          {filteredConversations.map((conv) => {
            const isSelected = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-900/70'
                }`}
                onClick={() => {
                  onSelectConversation(conv.id);
                  onCloseMobile();
                }}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-65" />
                <span className="text-[13px] truncate flex-1">{conv.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-all"
                  aria-label="Xóa hội thoại"
                  title="Xóa hội thoại"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {filteredConversations.length === 0 && (
            <p className="px-2 py-3 text-xs text-slate-400 dark:text-slate-500 text-center">
              Không có hội thoại phù hợp
            </p>
          )}
        </div>
      </div>

      {/* Bottom Area: Token Meter + Google Workspace Plugins Card ONLY */}
      <div className="p-3 border-t border-slate-200/85 dark:border-slate-800/90 space-y-2.5 bg-white/60 dark:bg-slate-950/80 shrink-0">
        {/* Token Meter & Account / Role Admin Links */}
        {authSession ? (
          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {authSession.user.picture ? (
                  <img
                    src={authSession.user.picture}
                    alt={authSession.user.name}
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                    {(authSession.user.name || authSession.user.email).slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {authSession.user.name}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 truncate">
                    {authSession.user.role === 'super_admin'
                      ? 'Super Admin'
                      : authSession.user.role === 'workspace_admin'
                      ? 'Workspace Admin'
                      : 'Member'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                title="Đăng xuất"
                aria-label="Đăng xuất"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            {(() => {
              const hasCustomKey = Boolean(authSession.workspace?.has_custom_openrouter_key);
              const wsQuota =
                authSession.workspace?.total_token_quota || authSession.user.token_limit || 200_000;
              const wsUsed = authSession.workspace?.tokens_used ?? authSession.user.tokens_used ?? 0;
              const userLimit = authSession.user.token_limit || 0;
              const userUsed = authSession.user.tokens_used || 0;
              const showPersonalLine =
                !hasCustomKey && userLimit > 0 && userLimit < wsQuota;
              const pct = hasCustomKey
                ? 100
                : Math.min(100, Math.round((wsUsed / Math.max(1, wsQuota)) * 100));
              const isExhausted =
                !hasCustomKey &&
                (wsUsed >= wsQuota || (userLimit > 0 && userUsed >= userLimit));

              return (
                <div className="space-y-1.5">
                  {hasCustomKey ? (
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                        <Zap className="w-3 h-3 text-emerald-500" />
                        <span>BYOK • Không giới hạn</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ∞
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-1 text-[10.5px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                          <Zap
                            className={`w-3 h-3 ${
                              isExhausted ? 'text-rose-500' : 'text-indigo-500'
                            }`}
                          />
                          <span>Gói miễn phí</span>
                        </span>
                        <span
                          className={`font-mono text-[10px] font-bold ${
                            isExhausted
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {pct}%
                        </span>
                      </div>
                      <div className="text-[10.5px] font-medium text-slate-700 dark:text-slate-200 leading-snug">
                        Đã dùng{' '}
                        <span className="font-mono font-bold">
                          {wsUsed.toLocaleString('vi-VN')}
                        </span>{' '}
                        /{' '}
                        <span className="font-mono font-bold">
                          {wsQuota.toLocaleString('vi-VN')}
                        </span>{' '}
                        tokens miễn phí
                      </div>
                    </div>
                  )}

                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        hasCustomKey
                          ? 'bg-emerald-500'
                          : pct >= 95 || isExhausted
                          ? 'bg-rose-500'
                          : pct >= 75
                          ? 'bg-amber-500'
                          : 'bg-gradient-to-r from-indigo-500 to-blue-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {showPersonalLine && (
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                      <span>Hạn mức cá nhân:</span>
                      <span className="font-mono font-semibold">
                        {userUsed.toLocaleString('vi-VN')} / {userLimit.toLocaleString('vi-VN')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => {
                onOpenTopupModal();
                onCloseMobile();
              }}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                authSession.workspace?.has_custom_openrouter_key
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80'
                  : 'bg-violet-50 dark:bg-violet-950/50 border-violet-200/80 dark:border-violet-800/70 text-violet-800 dark:text-violet-300 hover:bg-violet-100/80 dark:hover:bg-violet-900/50'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {authSession.workspace?.has_custom_openrouter_key
                  ? 'Quản lý OpenRouter Key riêng'
                  : 'Gắn API Key riêng (Không giới hạn)'}
              </span>
            </button>

            {(authSession.user.role === 'super_admin' ||
              authSession.user.role === 'workspace_admin') && (
              <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                {authSession.user.role === 'super_admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateSuperAdmin();
                      onCloseMobile();
                    }}
                    className="w-full inline-flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Super Admin</span>
                    </span>
                    <span className="text-[10px] font-mono opacity-80">/super-admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onNavigateWorkspaceAdmin();
                    onCloseMobile();
                  }}
                  className="w-full inline-flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>Workspace Admin</span>
                  </span>
                  <span className="text-[10px] font-mono opacity-80">/workspace-admin</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          (() => {
            const pct = Math.min(
              100,
              Math.round((guestUsage.tokens_used / Math.max(1, guestUsage.limit)) * 100)
            );
            const isExhausted = guestUsage.tokens_used >= guestUsage.limit;
            return (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft space-y-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                      <Zap
                        className={`w-3.5 h-3.5 ${
                          isExhausted ? 'text-rose-500' : 'text-amber-500'
                        }`}
                      />
                      <span>Dùng thử:</span>
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        isExhausted
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {guestUsage.tokens_used.toLocaleString('vi-VN')} /{' '}
                      {guestUsage.limit.toLocaleString('vi-VN')} tokens
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isExhausted
                          ? 'bg-rose-500'
                          : pct >= 75
                          ? 'bg-amber-500'
                          : 'bg-gradient-to-r from-indigo-500 to-blue-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void onGoogleSignIn();
                    onCloseMobile();
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-[11px] font-semibold shadow-sm transition-all"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Đăng nhập Google (Nhận 200K)</span>
                </button>
              </div>
            );
          })()
        )}

        {/* Single Bottom Tool Card: Google Workspace Plugins */}
        <button
          type="button"
          onClick={() => {
            onOpenPlugins();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 shadow-soft transition-all text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 shrink-0">
              <Plug className="w-3.5 h-3.5" />
              <span
                className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                  googlePluginConnected
                    ? googlePluginEnabled
                      ? 'bg-emerald-500'
                      : 'bg-amber-400'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                Công cụ (Plugins)
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                Gmail, Calendar, Drive, Docs, Sheets
              </div>
            </div>
          </div>
          <span
            className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0 ${
              googlePluginConnected
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {googlePluginConnected ? 'Đã kết nối' : 'Kết nối'}
          </span>
        </button>

        {/* Subtle Legal Links for Google OAuth Verification */}
        <div className="flex items-center justify-center gap-2.5 pt-0.5 text-[10.5px] text-slate-400 dark:text-slate-500">
          <a
            href="/privacy"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline underline-offset-2 transition-colors"
          >
            Chính sách bảo mật
          </a>
          <span>•</span>
          <a
            href="/terms"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline underline-offset-2 transition-colors"
          >
            Điều khoản dịch vụ
          </a>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex bg-slate-950/50 backdrop-blur-sm animate-fade-in"
          onClick={onCloseMobile}
        >
          <div className="h-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
