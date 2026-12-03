import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  AssistantResponse,
  AuthSession,
  BackendUser,
  BackendWorkspace,
  ChatTurn,
  Conversation,
  DomainConfig,
  FileAttachment,
  GoogleWorkspaceSession,
  GuestUsageState,
  QuotaStatus,
  WorkspaceActionResult,
} from '../../types';
import { getAgentById } from '../../data/agents';
import { DEFAULT_OPENROUTER_MODEL_ID, getModelById } from '../../data/models';
import {
  ChatApiError,
  ChatHistoryMessage,
  streamCompletion,
} from '../../services/aiClient';
import {
  checkChatQuotaFromApi,
  loadLocalGuestFallback,
} from '../../services/backendApi';
import {
  buildGoogleWorkspaceSystemPrompt,
  buildPendingWorkspaceAction,
  connectGoogleWorkspace,
  disconnectGoogleWorkspace,
  executeGoogleWorkspaceAction,
  extractGoogleWorkspaceActions,
  isGoogleWorkspaceConnected,
  loadGoogleWorkspaceSession,
  sanitizeStreamingWorkspaceContent,
  saveGoogleWorkspaceSession,
} from '../../services/googleWorkspace';
import {
  clearAllLocalData,
  DEFAULT_DOMAIN_CONFIG,
  loadConversations,
  saveConversations,
} from '../../services/storage';
import { Sidebar } from './Sidebar';
import { ChatArea } from './ChatArea';
import { InspectorPanel } from './InspectorPanel';
import { PluginsModal } from './PluginsModal';
import { QuotaModalMode, QuotaUpgradeModal } from './QuotaUpgradeModal';

interface WorkspaceAppProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  domainConfig: DomainConfig;
  authSession: AuthSession | null;
  onGoogleSignIn: () => Promise<void>;
  onSyncFromGoogleToken: (accessToken: string) => Promise<void>;
  onSignOut: () => void;
  onUpdateAuthState: (patch: {
    user: BackendUser;
    workspace: BackendWorkspace | null;
    quotaStatus: QuotaStatus;
  }) => void;
  onNavigateSuperAdmin: () => void;
  onNavigateWorkspaceAdmin: (workspaceId?: string) => void;
  onSaveDomainConfig: (config: DomainConfig) => void;
  onBackToLanding: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, desc?: string) => void;
  launchIntent?: {
    initialPrompt?: string;
    openApiModal?: boolean;
  } | null;
  onClearLaunchIntent: () => void;
}

function createFreshConversation(): Conversation {
  const now = Date.now();
  return {
    id: `conv-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'Cuộc trò chuyện mới',
    agentId: 'general',
    createdAt: now,
    updatedAt: now,
    primaryModelId: DEFAULT_OPENROUTER_MODEL_ID,
    secondaryModelId: DEFAULT_OPENROUTER_MODEL_ID,
    isSplitMode: false,
    temperature: 0.7,
    turns: [],
  };
}

export const WorkspaceApp: React.FC<WorkspaceAppProps> = ({
  theme,
  onToggleTheme,
  domainConfig,
  authSession,
  onGoogleSignIn,
  onSyncFromGoogleToken,
  onSignOut,
  onUpdateAuthState,
  onNavigateSuperAdmin,
  onNavigateWorkspaceAdmin,
  onSaveDomainConfig,
  onBackToLanding,
  onNotify,
  launchIntent,
  onClearLaunchIntent,
}) => {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = loadConversations();
    if (saved.length === 0) return [createFreshConversation()];
    // Ensure legacy conversations seamlessly default to valid OpenRouter model (openrouter/auto)
    return saved.map((c) => ({
      ...c,
      isSplitMode: false,
      primaryModelId: getModelById(c.primaryModelId).id,
    }));
  });
  const [activeId, setActiveId] = useState<string>(() => conversations[0].id);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pluginsModalOpen, setPluginsModalOpen] = useState(false);
  const [quotaModal, setQuotaModal] = useState<{ open: boolean; mode: QuotaModalMode }>({
    open: false,
    mode: 'topup',
  });
  const [guestUsage, setGuestUsage] = useState<GuestUsageState>(() =>
    loadLocalGuestFallback()
  );
  const [googleSession, setGoogleSession] = useState<GoogleWorkspaceSession | null>(() =>
    loadGoogleWorkspaceSession()
  );
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync guest daily IP usage from D1 on load when not logged in
  useEffect(() => {
    if (authSession?.sessionToken) return;
    let cancelled = false;
    checkChatQuotaFromApi(null).then((res) => {
      if (cancelled) return;
      if (res.backendAvailable && res.guestUsage) {
        setGuestUsage(res.guestUsage);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authSession?.sessionToken]);

  const googlePluginConnected = isGoogleWorkspaceConnected(googleSession);
  const googlePluginEnabled = Boolean(googlePluginConnected && googleSession?.enabled);

  const handleConnectGoogle = useCallback(
    async (forceConsent = false) => {
      try {
        const session = await connectGoogleWorkspace(forceConsent);
        setGoogleSession(session);
        void onSyncFromGoogleToken(session.accessToken);
        onNotify(
          'success',
          'Đã kết nối Google Workspace (Full)',
          'Calendar, Gmail, Drive, Docs, Sheets & Tasks đã sẵn sàng trong khung chat.'
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể kết nối Google Workspace.';
        onNotify('error', 'Kết nối Google thất bại', msg);
      }
    },
    [onNotify, onSyncFromGoogleToken]
  );

  const handleDisconnectGoogle = useCallback(() => {
    disconnectGoogleWorkspace(googleSession?.accessToken);
    setGoogleSession(null);
    onNotify(
      'info',
      'Đã ngắt kết nối Google Workspace',
      'Access token đã được xóa khỏi phiên làm việc hiện tại.'
    );
  }, [googleSession, onNotify]);

  const handleToggleGoogleEnabled = useCallback((enabled: boolean) => {
    setGoogleSession((prev) => {
      if (!prev) return null;
      const updated = { ...prev, enabled };
      saveGoogleWorkspaceSession(updated);
      return updated;
    });
  }, []);

  // Persist conversations to LocalStorage
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? conversations[0];

  const updateConversation = useCallback(
    (convId: string, updater: (conv: Conversation) => Conversation) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? updater(c) : c))
      );
    },
    []
  );

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }, []);

  const dispatchTurn = useCallback(
    async (
      conv: Conversation,
      prompt: string,
      attachments: FileAttachment[],
      replaceTurnId?: string
    ) => {
      // Pre-check client quota state so exhausted Guest or Free Trial users immediately see the upgrade / BYOK modal
      if (!authSession && guestUsage.tokens_used >= Math.max(1, guestUsage.limit)) {
        setQuotaModal({ open: true, mode: 'guest_limit' });
        return;
      }
      if (
        authSession &&
        !authSession.workspace?.has_custom_openrouter_key &&
        !authSession.quotaStatus.allowed
      ) {
        setQuotaModal({ open: true, mode: 'quota_exceeded' });
        return;
      }

      stopStreaming();

      const agent = getAgentById('general');
      const systemPrompt = conv.customSystemPrompt?.trim() || agent.systemPrompt;
      const model = getModelById(conv.primaryModelId);

      const turnId =
        replaceTurnId || `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const respId = `${turnId}-resp-0`;

      const initialResponse: AssistantResponse = {
        id: respId,
        modelId: model.id,
        modelName: model.name,
        provider: 'openrouter',
        content: '',
        status: 'loading',
      };

      const newTurn: ChatTurn = {
        id: turnId,
        createdAt: Date.now(),
        userMessage: prompt,
        attachments: attachments.length > 0 ? attachments : undefined,
        responses: [initialResponse],
        isSplit: false,
      };

      const priorTurns = replaceTurnId
        ? conv.turns.slice(
            0,
            Math.max(
              0,
              conv.turns.findIndex((t) => t.id === replaceTurnId)
            )
          )
        : conv.turns;

      const updatedTitle =
        priorTurns.length === 0
          ? prompt.slice(0, 44) + (prompt.length > 44 ? '...' : '')
          : conv.title;

      updateConversation(conv.id, (c) => ({
        ...c,
        title: updatedTitle,
        updatedAt: Date.now(),
        turns: replaceTurnId
          ? c.turns.map((t) => (t.id === replaceTurnId ? newTurn : t))
          : [...c.turns, newTurn],
      }));

      const activeGoogleToken =
        googlePluginEnabled && googleSession && isGoogleWorkspaceConnected(googleSession)
          ? googleSession.accessToken
          : null;
      const enableGoogleTools = Boolean(activeGoogleToken);

      const finalSystemPrompt = enableGoogleTools
        ? `${systemPrompt}\n${buildGoogleWorkspaceSystemPrompt()}`
        : systemPrompt;

      const messages: ChatHistoryMessage[] = [{ role: 'system', content: finalSystemPrompt }];
      for (const t of priorTurns) {
        let userText = t.userMessage;
        if (t.attachments && t.attachments.length > 0) {
          userText += t.attachments
            .map((a) => `\n\n[File: ${a.name}]\n\`\`\`\n${a.content}\n\`\`\``)
            .join('');
        }
        messages.push({ role: 'user', content: userText });
        const matchedResp = t.responses[0];
        if (matchedResp && matchedResp.content) {
          messages.push({ role: 'assistant', content: matchedResp.content });
        }
      }

      let currentUserText = prompt;
      if (attachments.length > 0) {
        currentUserText += attachments
          .map((a) => `\n\n[File: ${a.name}]\n\`\`\`\n${a.content}\n\`\`\``)
          .join('');
      }
      messages.push({ role: 'user', content: currentUserText });

      setIsStreaming(true);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const result = await streamCompletion({
          model,
          messages,
          temperature: conv.temperature,
          sessionToken: authSession?.sessionToken,
          signal: controller.signal,
          onChunk: (_delta, accumulated) => {
            const displayContent = enableGoogleTools
              ? sanitizeStreamingWorkspaceContent(accumulated)
              : accumulated;
            updateConversation(conv.id, (c) => ({
              ...c,
              turns: c.turns.map((t) =>
                t.id !== turnId
                  ? t
                  : {
                      ...t,
                      responses: t.responses.map((r) =>
                        r.id !== respId
                          ? r
                          : { ...r, content: displayContent, status: 'streaming' }
                      ),
                    }
              ),
            }));
          },
        });

        // Sync real-time token usage from /api/chat metadata event
        if (result.meta) {
          if (result.meta.isGuest && result.meta.guestUsage) {
            setGuestUsage(result.meta.guestUsage);
            if (result.meta.exceeded) {
              setQuotaModal({ open: true, mode: 'guest_limit' });
            }
          } else if (!result.meta.isGuest && result.meta.user && result.meta.quotaStatus) {
            onUpdateAuthState({
              user: result.meta.user,
              workspace: result.meta.workspace ?? null,
              quotaStatus: result.meta.quotaStatus,
            });
            if (!result.meta.usingCustomKey && !result.meta.quotaStatus.allowed) {
              setQuotaModal({ open: true, mode: 'quota_exceeded' });
            }
          }
        }

        if (enableGoogleTools && activeGoogleToken) {
          const { cleanedContent, actions } = extractGoogleWorkspaceActions(result.content);
          if (actions.length > 0) {
            const pendingActions: WorkspaceActionResult[] = actions.map((act, aIdx) =>
              buildPendingWorkspaceAction(act, `${respId}-act-${aIdx}`)
            );

            updateConversation(conv.id, (c) => ({
              ...c,
              updatedAt: Date.now(),
              turns: c.turns.map((t) =>
                t.id !== turnId
                  ? t
                  : {
                      ...t,
                      responses: t.responses.map((r) =>
                        r.id !== respId
                          ? r
                          : {
                              ...r,
                              content:
                                cleanedContent ||
                                'Mình đã trích xuất thông tin và đang thực hiện trên Google Workspace của bạn:',
                              status: 'done',
                              metrics: result.metrics,
                              workspaceActions: pendingActions,
                            }
                      ),
                    }
              ),
            }));

            const executedResults = await Promise.all(
              actions.map((act) => executeGoogleWorkspaceAction(activeGoogleToken, act))
            );

            const successTitles: Record<WorkspaceActionResult['kind'], string> = {
              calendar_event: 'Đã tạo sự kiện Google Calendar',
              gmail_draft: 'Đã lưu bản nháp trong Gmail',
              drive_search: 'Đã tìm kiếm trên Google Drive',
              google_doc: 'Đã tạo tài liệu Google Docs',
              google_sheet: 'Đã tạo bảng tính Google Sheets',
              google_task: 'Đã thêm việc cần làm Google Tasks',
            };
            const errorTitles: Record<WorkspaceActionResult['kind'], string> = {
              calendar_event: 'Lỗi tạo sự kiện Google Calendar',
              gmail_draft: 'Lỗi tạo bản nháp Gmail',
              drive_search: 'Lỗi tìm kiếm Google Drive',
              google_doc: 'Lỗi tạo tài liệu Google Docs',
              google_sheet: 'Lỗi tạo bảng tính Google Sheets',
              google_task: 'Lỗi tạo việc cần làm Google Tasks',
            };

            for (const res of executedResults) {
              if (res.status === 'success') {
                const detail =
                  res.summary ||
                  res.subject ||
                  res.title ||
                  (res.kind === 'drive_search'
                    ? `Tìm thấy ${res.files?.length || 0} tài liệu`
                    : undefined);
                onNotify('success', successTitles[res.kind], detail);
              } else if (res.status === 'error') {
                onNotify('error', errorTitles[res.kind], res.errorMessage);
                if (res.needsReconnect) {
                  saveGoogleWorkspaceSession(null);
                  setGoogleSession(null);
                }
              }
            }

            updateConversation(conv.id, (c) => ({
              ...c,
              updatedAt: Date.now(),
              turns: c.turns.map((t) =>
                t.id !== turnId
                  ? t
                  : {
                      ...t,
                      responses: t.responses.map((r) =>
                        r.id !== respId ? r : { ...r, workspaceActions: executedResults }
                      ),
                    }
              ),
            }));
            setIsStreaming(false);
            return;
          }
        }

        updateConversation(conv.id, (c) => ({
          ...c,
          updatedAt: Date.now(),
          turns: c.turns.map((t) =>
            t.id !== turnId
              ? t
              : {
                  ...t,
                  responses: t.responses.map((r) =>
                    r.id !== respId
                      ? r
                      : {
                          ...r,
                          content: result.content,
                          status: 'done',
                          metrics: result.metrics,
                        }
                  ),
                }
          ),
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          updateConversation(conv.id, (c) => ({
            ...c,
            turns: c.turns.map((t) =>
              t.id !== turnId
                ? t
                : {
                    ...t,
                    responses: t.responses.map((r) =>
                      r.id !== respId
                        ? r
                        : {
                            ...r,
                            status: 'done',
                            content: r.content || '_Đã dừng tạo phản hồi._',
                          }
                    ),
                  }
            ),
          }));
          setIsStreaming(false);
          return;
        }

        if (err instanceof ChatApiError) {
          if (err.guestUsage) setGuestUsage(err.guestUsage);
          if (err.user && err.quotaStatus) {
            onUpdateAuthState({
              user: err.user,
              workspace: err.workspace ?? null,
              quotaStatus: err.quotaStatus,
            });
          }

          if (err.code === 'GUEST_LIMIT_EXCEEDED') {
            setQuotaModal({ open: true, mode: 'guest_limit' });
          } else if (
            err.code === 'QUOTA_EXCEEDED' ||
            err.code === 'MISSING_OPENROUTER_KEY' ||
            err.code === 'OPENROUTER_KEY_ERROR'
          ) {
            setQuotaModal({
              open: true,
              mode: err.code === 'QUOTA_EXCEEDED' ? 'quota_exceeded' : 'topup',
            });
          }
        }

        const message =
          err instanceof Error ? err.message : 'Lỗi kết nối API không xác định.';
        onNotify('error', `Lỗi ${model.name}`, message);
        updateConversation(conv.id, (c) => ({
          ...c,
          turns: c.turns.map((t) =>
            t.id !== turnId
              ? t
              : {
                  ...t,
                  responses: t.responses.map((r) =>
                    r.id !== respId
                      ? r
                      : { ...r, status: 'error', errorMessage: message }
                  ),
                }
          ),
        }));
      } finally {
        setIsStreaming(false);
      }
    },
    [
      authSession,
      googlePluginEnabled,
      googleSession,
      guestUsage.limit,
      guestUsage.tokens_used,
      onNotify,
      onUpdateAuthState,
      stopStreaming,
      updateConversation,
    ]
  );

  // Handle launch intents coming from Landing Page
  useEffect(() => {
    if (!launchIntent) return;

    if (launchIntent.openApiModal) {
      setQuotaModal({ open: true, mode: 'topup' });
    }
    if (launchIntent.initialPrompt) {
      const fresh = createFreshConversation();
      setConversations((prev) => [fresh, ...prev]);
      setActiveId(fresh.id);
      setTimeout(() => {
        dispatchTurn(fresh, launchIntent.initialPrompt!, []);
      }, 60);
    }

    onClearLaunchIntent();
  }, [launchIntent, dispatchTurn, onClearLaunchIntent]);

  const handleNewChat = () => {
    stopStreaming();
    const fresh = createFreshConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
  };

  const handleDeleteConversation = (id: string) => {
    if (id === activeId) stopStreaming();
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createFreshConversation();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# ${activeConversation.title}`,
      `> Exported from GOAI WORKER (${new Date().toLocaleString('vi-VN')})`,
      '',
    ];
    for (const turn of activeConversation.turns) {
      lines.push(`## User\n\n${turn.userMessage}\n`);
      for (const resp of turn.responses) {
        lines.push(`### ${resp.modelName}\n\n${resp.content}\n`);
      }
      lines.push('---\n');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goai-worker-chat-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'Đã xuất hội thoại (.md)');
  };

  const handleClearAllData = () => {
    stopStreaming();
    clearAllLocalData();
    disconnectGoogleWorkspace(googleSession?.accessToken);
    setGoogleSession(null);
    const fresh = createFreshConversation();
    setConversations([fresh]);
    setActiveId(fresh.id);
    onSaveDomainConfig(DEFAULT_DOMAIN_CONFIG);
    onNotify(
      'info',
      'Đã xóa dữ liệu cục bộ',
      'Lịch sử hội thoại trên trình duyệt đã được đặt lại sạch sẽ.'
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Column 1: Left Sidebar */}
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversation.id}
        domainConfig={domainConfig}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onBackToLanding={() => {
          stopStreaming();
          onBackToLanding();
        }}
        onNewChat={handleNewChat}
        onSelectConversation={(id) => {
          stopStreaming();
          setActiveId(id);
        }}
        onDeleteConversation={handleDeleteConversation}
        onOpenPlugins={() => setPluginsModalOpen(true)}
        googlePluginConnected={googlePluginConnected}
        googlePluginEnabled={googlePluginEnabled}
        authSession={authSession}
        guestUsage={guestUsage}
        onGoogleSignIn={onGoogleSignIn}
        onOpenTopupModal={() => setQuotaModal({ open: true, mode: 'topup' })}
        onSignOut={onSignOut}
        onNavigateSuperAdmin={onNavigateSuperAdmin}
        onNavigateWorkspaceAdmin={() => onNavigateWorkspaceAdmin()}
      />

      {/* Column 2: Center Chat Workspace */}
      <ChatArea
        conversation={activeConversation}
        domainConfig={domainConfig}
        theme={theme}
        isStreaming={isStreaming}
        inspectorOpen={inspectorOpen}
        onToggleTheme={onToggleTheme}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onOpenKeyModal={(mode) => setQuotaModal({ open: true, mode: mode || 'topup' })}
        onOpenPlugins={() => setPluginsModalOpen(true)}
        googlePluginConnected={googlePluginConnected}
        googlePluginEnabled={googlePluginEnabled}
        authSession={authSession}
        guestUsage={guestUsage}
        onGoogleSignIn={onGoogleSignIn}
        onNavigateSuperAdmin={onNavigateSuperAdmin}
        onNavigateWorkspaceAdmin={() => onNavigateWorkspaceAdmin()}
        onUpdateConversation={(patch) =>
          updateConversation(activeConversation.id, (c) => ({ ...c, ...patch }))
        }
        onSendMessage={(content, files) =>
          dispatchTurn(activeConversation, content, files)
        }
        onStopStreaming={stopStreaming}
        onRegenerateTurn={(turnId) => {
          const target = activeConversation.turns.find((t) => t.id === turnId);
          if (target) {
            dispatchTurn(
              activeConversation,
              target.userMessage,
              target.attachments || [],
              turnId
            );
          }
        }}
        onNotify={onNotify}
      />

      {/* Column 3: Optional Right Inspector Panel */}
      <InspectorPanel
        conversation={activeConversation}
        allConversations={conversations}
        authSession={authSession}
        isOpen={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        onUpdateConversation={(patch) =>
          updateConversation(activeConversation.id, (c) => ({ ...c, ...patch }))
        }
        onOpenKeyModal={() => setQuotaModal({ open: true, mode: 'topup' })}
        onClearAllData={handleClearAllData}
        onExportMarkdown={handleExportMarkdown}
      />

      {/* Modals */}
      <PluginsModal
        isOpen={pluginsModalOpen}
        onClose={() => setPluginsModalOpen(false)}
        googleSession={googleSession}
        onConnectGoogle={handleConnectGoogle}
        onDisconnectGoogle={handleDisconnectGoogle}
        onToggleGoogleEnabled={handleToggleGoogleEnabled}
        onTryExamplePrompt={(prompt) => dispatchTurn(activeConversation, prompt, [])}
      />

      <QuotaUpgradeModal
        isOpen={quotaModal.open}
        mode={quotaModal.mode}
        onClose={() => setQuotaModal((prev) => ({ ...prev, open: false }))}
        authSession={authSession}
        guestUsage={guestUsage}
        onGoogleSignIn={onGoogleSignIn}
        onWorkspaceKeyUpdated={(patch) => onUpdateAuthState(patch)}
        onNotify={onNotify}
      />
    </div>
  );
};
