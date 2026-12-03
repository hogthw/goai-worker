import React, { useRef, useState, useEffect } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  FileCode2,
  KeyRound,
  LogIn,
  Menu,
  Moon,
  PanelRight,
  Paperclip,
  Plug,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
  Sun,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  AssistantResponse,
  AuthSession,
  Conversation,
  DomainConfig,
  FileAttachment,
  GuestUsageState,
} from '../../types';
import { estimateTokens, formatUsd } from '../../data/models';
import { QUICK_PROMPTS } from '../../data/agents';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { ModelSelector } from './ModelSelector';
import { GoogleActionCard } from './GoogleActionCard';

interface ChatAreaProps {
  conversation: Conversation;
  domainConfig: DomainConfig;
  theme: 'light' | 'dark';
  isStreaming: boolean;
  inspectorOpen: boolean;
  onToggleTheme: () => void;
  onToggleInspector: () => void;
  onOpenMobileSidebar: () => void;
  onOpenKeyModal: (mode?: 'guest_limit' | 'quota_exceeded' | 'topup') => void;
  onOpenPlugins: () => void;
  googlePluginConnected: boolean;
  googlePluginEnabled: boolean;
  authSession: AuthSession | null;
  guestUsage: GuestUsageState;
  onGoogleSignIn: () => Promise<void>;
  onNavigateSuperAdmin: () => void;
  onNavigateWorkspaceAdmin: () => void;
  onUpdateConversation: (patch: Partial<Conversation>) => void;
  onSendMessage: (content: string, attachments: FileAttachment[]) => void;
  onStopStreaming: () => void;
  onRegenerateTurn: (turnId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, desc?: string) => void;
}

const ALLOWED_EXTENSIONS = ['.txt', '.md', '.csv', '.json'];

const STARTER_PROMPTS = [
  'Đặt lịch họp với team lúc 10h sáng mai trên Google Calendar.',
  'Soạn email chuyên nghiệp gửi khách hàng cập nhật tiến độ dự án tuần này.',
  'Tạo bảng tính Google Sheets theo dõi kế hoạch và ngân sách triển khai quý tới.',
];

export const ChatArea: React.FC<ChatAreaProps> = ({
  conversation,
  domainConfig,
  theme,
  isStreaming,
  inspectorOpen,
  onToggleTheme,
  onToggleInspector,
  onOpenMobileSidebar,
  onOpenKeyModal,
  onOpenPlugins,
  googlePluginConnected,
  googlePluginEnabled,
  authSession,
  guestUsage,
  onGoogleSignIn,
  onNavigateSuperAdmin,
  onNavigateWorkspaceAdmin,
  onUpdateConversation,
  onSendMessage,
  onStopStreaming,
  onRegenerateTurn,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const [showQuickPrompts, setShowQuickPrompts] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const workspaceDisplayName =
    authSession?.workspace?.name || domainConfig.workspaceName || 'GOAI WORKER';

  const isGuestExhausted =
    !authSession && guestUsage.tokens_used >= Math.max(1, guestUsage.limit);
  const isFreeQuotaExhausted = Boolean(
    authSession &&
      !authSession.workspace?.has_custom_openrouter_key &&
      !authSession.quotaStatus.allowed
  );
  const isSendBlocked = isGuestExhausted || isFreeQuotaExhausted;

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  // Smooth scroll when turns update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conversation.turns.length, isStreaming]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      const lowerName = file.name.toLowerCase();
      const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
      if (!validExt) {
        onNotify(
          'warning',
          'Định dạng file chưa hỗ trợ',
          `Chỉ hỗ trợ đính kèm file văn bản: ${ALLOWED_EXTENSIONS.join(', ')}`
        );
        continue;
      }
      if (file.size > 512 * 1024) {
        onNotify('warning', 'File quá lớn', 'Giới hạn tối đa 512KB cho mỗi tệp đính kèm.');
        continue;
      }
      try {
        const text = await file.text();
        const item: FileAttachment = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'text/plain',
          content: text,
          estimatedTokens: estimateTokens(text),
        };
        setAttachments((prev) => [...prev, item]);
        onNotify('info', `Đã đính kèm ${file.name}`, `~${item.estimatedTokens.toLocaleString()} tokens`);
      } catch {
        onNotify('error', 'Không thể đọc tệp', `Đã xảy ra lỗi khi đọc ${file.name}`);
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = () => {
    if (isStreaming) return;
    if (isGuestExhausted) {
      onOpenKeyModal('guest_limit');
      return;
    }
    if (isFreeQuotaExhausted) {
      onOpenKeyModal('quota_exceeded');
      return;
    }
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) return;
    const finalPrompt =
      trimmed || 'Hãy phân tích và tóm tắt chi tiết nội dung các tệp đính kèm.';
    onSendMessage(finalPrompt, attachments);
    setInput('');
    setAttachments([]);
    setShowQuickPrompts(false);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
      onNotify('success', 'Đã sao chép câu trả lời');
    } catch {
      // ignore
    }
  };

  const renderResponseCard = (resp: AssistantResponse, turnId: string) => {
    return (
      <div
        key={resp.id}
        className={`flex flex-col rounded-2xl border bg-white dark:bg-slate-900/90 transition-all ${
          resp.status === 'error'
            ? 'border-rose-200 dark:border-rose-900/70'
            : 'border-slate-200/90 dark:border-slate-800 shadow-soft'
        }`}
      >
        {/* Model Header Bar */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-950/40 rounded-t-2xl">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0" />
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {resp.modelName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {resp.status === 'done' && (
              <button
                type="button"
                onClick={() => handleCopyText(resp.id, resp.content)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
                title="Sao chép nội dung"
              >
                {copiedId === resp.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Response Body */}
        <div className="px-4 py-4 flex-1">
          {resp.status === 'loading' && (
            <div className="space-y-2.5 py-1 animate-pulse-soft" aria-label="Đang tạo phản hồi">
              <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-full w-3/4" />
              <div className="h-3.5 bg-slate-200/80 dark:bg-slate-800/80 rounded-full w-full" />
              <div className="h-3.5 bg-slate-200/60 dark:bg-slate-800/60 rounded-full w-5/6" />
              <div className="h-3.5 bg-indigo-100 dark:bg-indigo-950/70 rounded-full w-2/5" />
            </div>
          )}

          {resp.status === 'error' && (
            <div className="flex items-start gap-3 p-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="font-semibold">Không thể nhận phản hồi từ {resp.modelName}</p>
                <p className="leading-relaxed opacity-90">{resp.errorMessage}</p>
                <button
                  type="button"
                  onClick={() => onOpenKeyModal('topup')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100/60 dark:hover:bg-rose-950 transition-colors"
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Gắn OpenRouter API Key riêng (BYOK)</span>
                </button>
              </div>
            </div>
          )}

          {(resp.status === 'streaming' || resp.status === 'done') && (
            <>
              {resp.content && (
                <MarkdownRenderer
                  content={resp.content}
                  isStreaming={resp.status === 'streaming'}
                />
              )}
              {resp.workspaceActions && resp.workspaceActions.length > 0 && (
                <div className="space-y-2.5">
                  {resp.workspaceActions.map((act) => (
                    <GoogleActionCard
                      key={act.id}
                      action={act}
                      onOpenPlugins={onOpenPlugins}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Telemetry Metrics Footer */}
        {resp.metrics && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span
                className="inline-flex items-center gap-1"
                title={`In: ${resp.metrics.inputTokens} / Out: ${resp.metrics.outputTokens}`}
              >
                <Cpu className="w-3 h-3 text-slate-400" />
                {resp.metrics.totalTokens.toLocaleString()} tokens
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                ~{formatUsd(resp.metrics.costUsd)}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-500" />
                {(resp.metrics.latencyMs / 1000).toFixed(1)}s
              </span>
            </div>

            {!isStreaming && (
              <button
                type="button"
                onClick={() => onRegenerateTurn(turnId)}
                className="inline-flex items-center gap-1 font-sans text-[11px] text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                title="Tạo lại câu trả lời"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Tạo lại</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 h-full bg-white dark:bg-slate-950">
      {/* ================================================================= */}
      {/* MINIMALIST TOP TOOLBAR: MODEL SELECTOR + ROLE/STATUS CONTROLS     */}
      {/* ================================================================= */}
      <header className="relative z-30 min-h-14 px-3 sm:px-5 py-2 border-b border-slate-200/85 dark:border-slate-800/90 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {/* Left: Mobile Menu + Single Clean Model Picker */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
            aria-label="Mở thanh bên"
          >
            <Menu className="w-4 h-4" />
          </button>

          <ModelSelector
            value={conversation.primaryModelId}
            onChange={(val) => onUpdateConversation({ primaryModelId: val })}
            disabled={isStreaming}
            labelPrefix="Chọn mô hình AI"
          />
        </div>

        {/* Right: Role Admin Shortcuts + Theme + Inspector */}
        <div className="flex items-center gap-2">
          {authSession?.user.role === 'super_admin' && (
            <button
              type="button"
              onClick={onNavigateSuperAdmin}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-50 text-violet-700 border border-violet-200/80 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70 hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-colors"
              title="Mở trang quản trị Super Admin (/super-admin)"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Super Admin</span>
            </button>
          )}

          {(authSession?.user.role === 'workspace_admin' ||
            authSession?.user.role === 'super_admin') && (
            <button
              type="button"
              onClick={onNavigateWorkspaceAdmin}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors"
              title="Mở trang quản trị nhân sự (/workspace-admin)"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Workspace Admin</span>
            </button>
          )}

          {!authSession && (
            <button
              type="button"
              onClick={() => void onGoogleSignIn()}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
              title="Đăng nhập Google để đồng bộ phân quyền & hạn mức Token"
            >
              <LogIn className="w-3 h-3" />
              <span>Đăng nhập</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl border border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            aria-label="Chuyển đổi Dark/Light Mode"
            title={theme === 'dark' ? 'Chuyển sang Light Mode' : 'Chuyển sang Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleInspector}
            className={`hidden xl:inline-flex p-2 rounded-xl border transition-colors ${
              inspectorOpen
                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
            }`}
            aria-label="Bật/tắt bảng thông số"
            title="Bật/tắt bảng thông số"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* SINGLE FOCUSED MESSAGE STREAM                                     */}
      {/* ================================================================= */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-7">
          {conversation.turns.length === 0 ? (
            /* Clean Empty Welcome State */
            <div className="py-14 sm:py-20 text-center space-y-8 animate-fade-in">
              <div className="max-w-xl mx-auto space-y-2.5">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Hôm nay {workspaceDisplayName} có thể hỗ trợ gì cho bạn?
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Hỏi đáp thông minh, soạn thảo tài liệu và thao tác trực tiếp trên Google Calendar, Gmail, Drive, Docs & Sheets.
                </p>
              </div>

              {/* Clean Starter Prompts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left">
                {STARTER_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendMessage(prompt, [])}
                    className="group p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/70 hover:bg-white dark:hover:bg-slate-900 border border-slate-200/85 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 shadow-soft hover:shadow-elevated transition-all flex flex-col justify-between gap-3"
                  >
                    <p className="text-[13px] font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                      {prompt}
                    </p>
                    <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                      Gửi ngay →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Single-Stream Chat Turns */
            conversation.turns.map((turn) => {
              const primaryResp = turn.responses[0];
              return (
                <div key={turn.id} className="space-y-4 animate-fade-in">
                  {/* User Message */}
                  <div className="flex justify-end">
                    <div className="max-w-2xl rounded-2xl rounded-tr-md px-4 py-3 bg-slate-900 dark:bg-indigo-600 text-white shadow-soft space-y-2">
                      {turn.attachments && turn.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {turn.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-mono text-white/95"
                            >
                              <FileCode2 className="w-3 h-3" />
                              <span>{att.name}</span>
                              <span className="opacity-70">
                                ({att.estimatedTokens} tok)
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">
                        {turn.userMessage}
                      </p>
                    </div>
                  </div>

                  {/* Single Focused Assistant Response */}
                  {primaryResp && <div>{renderResponseCard(primaryResp, turn.id)}</div>}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} className="h-2" />
        </div>
      </div>

      {/* ================================================================= */}
      {/* CLEAN BOTTOM COMPOSER                                             */}
      {/* ================================================================= */}
      <div className="px-3 sm:px-6 pb-4 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 shrink-0">
        <div className="mx-auto max-w-3xl space-y-2.5">
          {/* Self-Service Freemium / BYOK Exhaustion Banner */}
          {isFreeQuotaExhausted && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-50 via-amber-50/70 to-violet-50/70 dark:from-rose-950/45 dark:via-slate-900 dark:to-violet-950/45 border border-rose-200/90 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  <strong>Bạn đã dùng hết gói Token miễn phí trải nghiệm.</strong> Hãy gắn{' '}
                  <strong>OpenRouter API Key của riêng bạn (BYOK)</strong> để tiếp tục sử dụng không giới hạn.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenKeyModal('quota_exceeded')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 shadow-sm transition-all"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Gắn API Key riêng</span>
                </button>
                <a
                  href="https://openrouter.ai/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span>openrouter.ai/keys</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {isGuestExhausted && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-white to-indigo-50/80 dark:from-amber-950/40 dark:via-slate-900 dark:to-indigo-950/40 border border-amber-200/90 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  Bạn đã dùng hết <strong>5.000 tokens</strong> dùng thử hôm nay. Đăng nhập{' '}
                  <strong>Google</strong> ngay để nhận gói Token trải nghiệm lớn hơn (
                  <strong>100.000 – 200.000 tokens miễn phí</strong>).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onGoogleSignIn()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm shrink-0 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập Google ngay</span>
              </button>
            </div>
          )}
          {showQuickPrompts && (
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-wrap gap-1.5 animate-slide-up">
              {QUICK_PROMPTS.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setInput((prev) => (prev ? `${prev}\n${tpl.prompt}` : tpl.prompt));
                    setShowQuickPrompts(false);
                    textareaRef.current?.focus();
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((file) => (
                <div
                  key={file.id}
                  className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-xs text-indigo-800 dark:text-indigo-200"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="font-medium max-w-[160px] truncate">{file.name}</span>
                  <span className="text-[10.5px] font-mono opacity-75">
                    ~{file.estimatedTokens} tok
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((f) => f.id !== file.id))
                    }
                    className="p-0.5 rounded hover:bg-indigo-200/70 dark:hover:bg-indigo-900"
                    aria-label={`Xóa tệp ${file.name}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Main Input Box */}
          <div className="rounded-2xl border border-slate-300/90 dark:border-slate-700/90 bg-white dark:bg-slate-900 shadow-soft focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhập tin nhắn cho GOAI WORKER..."
              className="w-full px-4 pt-3.5 pb-2 bg-transparent text-sm sm:text-[14.5px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none resize-none max-h-[180px]"
            />

            <div className="px-3 pb-2.5 pt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,.json"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
                  title="Đính kèm file văn bản (.txt, .md, .csv, .json)"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đính kèm</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowQuickPrompts((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    showQuickPrompts
                      ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                  title="Chọn Prompt mẫu nhanh"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prompt mẫu</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenPlugins}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    googlePluginConnected && googlePluginEnabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                  title={
                    googlePluginConnected && googlePluginEnabled
                      ? 'Google Workspace đang bật: Calendar, Gmail, Drive, Docs, Sheets, Tasks'
                      : 'Kết nối Google Workspace (Full)'
                  }
                >
                  <Plug className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Google Workspace</span>
                  {googlePluginConnected && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        googlePluginEnabled ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                    />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="hidden md:inline text-[11px] text-slate-400 dark:text-slate-500">
                  Enter gửi • Shift+Enter xuống dòng
                </span>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Dừng</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={(!input.trim() && attachments.length === 0) && !isSendBlocked}
                    onClick={handleSubmit}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white transition-all shadow-sm active:scale-[0.98] ${
                      isSendBlocked
                        ? 'bg-violet-600 hover:bg-violet-700'
                        : 'bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed'
                    }`}
                  >
                    {isFreeQuotaExhausted ? (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Gắn Key (BYOK)</span>
                      </>
                    ) : isGuestExhausted ? (
                      <>
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Đăng nhập</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Gửi</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
