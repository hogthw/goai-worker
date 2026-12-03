import React, { useState, useEffect, useCallback } from 'react';
import {
  AppView,
  AuthSession,
  BackendUser,
  BackendWorkspace,
  DomainConfig,
  QuotaStatus,
  ToastItem,
} from './types';
import {
  loadDomainConfig,
  loadTheme,
  saveDomainConfig,
  saveTheme,
} from './services/storage';
import {
  loadAuthSession,
  loadPendingInviteCode,
  refreshAuthSession,
  saveAuthSession,
  savePendingInviteCode,
  syncAuthWithBackend,
} from './services/backendApi';
import {
  fetchGoogleUserProfile,
  signInWithGoogleAccount,
} from './services/googleWorkspace';
import { LandingPage } from './components/landing/LandingPage';
import { WorkspaceApp } from './components/workspace/WorkspaceApp';
import { SuperAdminPage } from './components/admin/SuperAdminPage';
import { WorkspaceAdminPage } from './components/admin/WorkspaceAdminPage';
import { WorkspaceOnboardingPage } from './components/onboarding/WorkspaceOnboardingPage';
import { LegalPage } from './components/legal/LegalPage';
import { ToastContainer } from './components/ToastContainer';

interface LaunchIntent {
  initialPrompt?: string;
  openApiModal?: boolean;
}

function getRouteFromLocation(): {
  view: AppView;
  workspaceId?: string;
  inviteCode?: string;
} {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const workspaceId = params.get('workspace_id') || undefined;
  const inviteCode = (params.get('invite') || params.get('code') || '').trim().toUpperCase() || undefined;

  if (inviteCode) {
    savePendingInviteCode(inviteCode);
  }

  if (path === '/privacy' || path === '/privacy.html') return { view: 'privacy' };
  if (path === '/terms' || path === '/terms.html') return { view: 'terms' };
  if (path === '/super-admin') return { view: 'super-admin' };
  if (path === '/workspace-admin') return { view: 'workspace-admin', workspaceId };
  if (path === '/workspace' || path === '/join' || inviteCode || window.location.hash === '#workspace') {
    return { view: 'workspace', inviteCode };
  }
  return { view: 'landing' };
}

export function App() {
  const initialRoute = getRouteFromLocation();
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [adminTargetWorkspaceId, setAdminTargetWorkspaceId] = useState<string | undefined>(
    initialRoute.workspaceId
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [domainConfig, setDomainConfig] = useState<DomainConfig>(() =>
    loadDomainConfig()
  );
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    loadAuthSession()
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [launchIntent, setLaunchIntent] = useState<LaunchIntent | null>(null);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const next = getRouteFromLocation();
      setView(next.view);
      setAdminTargetWorkspaceId(next.workspaceId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Refresh session state from D1 on load if signed in
  useEffect(() => {
    if (!authSession?.sessionToken) return;
    let cancelled = false;
    refreshAuthSession(authSession.sessionToken)
      .then((fresh) => {
        if (cancelled) return;
        const updated: AuthSession = {
          sessionToken: authSession.sessionToken,
          user: fresh.user,
          workspace: fresh.workspace,
          quotaStatus: fresh.quotaStatus,
        };
        setAuthSession(updated);
        saveAuthSession(updated);
      })
      .catch(() => {
        // Keep current session silently if offline or running Vite without Functions
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Update document title
  useEffect(() => {
    const activeWorkspaceTitle = authSession?.workspace?.name || 'GOAI WORKER';
    if (view === 'privacy') {
      document.title = `Chính sách bảo mật / Privacy Policy — ${activeWorkspaceTitle}`;
    } else if (view === 'terms') {
      document.title = `Điều khoản dịch vụ / Terms of Service — ${activeWorkspaceTitle}`;
    } else if (view === 'super-admin') {
      document.title = `Super Admin — ${activeWorkspaceTitle}`;
    } else if (view === 'workspace-admin') {
      document.title = `Workspace Admin — ${activeWorkspaceTitle}`;
    } else {
      document.title = `${activeWorkspaceTitle} — Trợ lý AI Doanh nghiệp`;
    }
  }, [authSession?.workspace?.name, view]);

  const notify = useCallback(
    (type: ToastItem['type'], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigateTo = useCallback((target: AppView, workspaceId?: string) => {
    setView(target);
    setAdminTargetWorkspaceId(workspaceId);
    let url = '/';
    if (target === 'workspace') url = '/workspace';
    else if (target === 'privacy') url = '/privacy';
    else if (target === 'terms') url = '/terms';
    else if (target === 'super-admin') url = '/super-admin';
    else if (target === 'workspace-admin') {
      url = workspaceId
        ? `/workspace-admin?workspace_id=${encodeURIComponent(workspaceId)}`
        : '/workspace-admin';
    }
    window.history.pushState(null, '', url);
    window.scrollTo({ top: 0 });
  }, []);

  const handleSaveDomainConfig = useCallback((cfg: DomainConfig) => {
    setDomainConfig(cfg);
    saveDomainConfig(cfg);
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      const googleUser = await signInWithGoogleAccount();
      const pendingCode = loadPendingInviteCode() || undefined;
      const session = await syncAuthWithBackend({
        ...googleUser,
        invite_code: pendingCode,
      });
      if (session.joinedViaInvite) {
        savePendingInviteCode(null);
      }
      setAuthSession(session);
      const roleLabel =
        session.user.role === 'super_admin'
          ? 'Super Admin'
          : session.user.role === 'workspace_admin'
          ? 'Workspace Admin'
          : 'Member';
      notify(
        'success',
        `Xin chào ${session.user.name} (${roleLabel})`,
        session.joinedViaInvite && session.workspace
          ? `Đã tự động gia nhập Workspace "${session.workspace.name}" qua Link mời!`
          : session.workspace
          ? `Workspace: ${session.workspace.name}`
          : 'Vui lòng tạo hoặc chọn Workspace để bắt đầu.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể đăng nhập Google.';
      notify('error', 'Đăng nhập thất bại', msg);
    }
  }, [notify]);

  const handleSyncFromGoogleToken = useCallback(async (accessToken: string) => {
    try {
      const profile = await fetchGoogleUserProfile(accessToken);
      const pendingCode = loadPendingInviteCode() || undefined;
      const session = await syncAuthWithBackend({
        ...profile,
        accessToken,
        invite_code: pendingCode,
      });
      if (session.joinedViaInvite) {
        savePendingInviteCode(null);
      }
      setAuthSession(session);
    } catch {
      // Do not interrupt Google Workspace OAuth flow if /api/auth/sync is unavailable locally
    }
  }, []);

  const handleSignOut = useCallback(() => {
    saveAuthSession(null);
    setAuthSession(null);
    notify('info', 'Đã đăng xuất tài khoản Google');
    if (view === 'super-admin' || view === 'workspace-admin') {
      navigateTo('workspace');
    }
  }, [navigateTo, notify, view]);

  const handleUpdateAuthState = useCallback(
    (patch: {
      user: BackendUser;
      workspace: BackendWorkspace | null;
      quotaStatus: QuotaStatus;
    }) => {
      setAuthSession((prev) => {
        if (!prev) return prev;
        const next: AuthSession = {
          ...prev,
          user: patch.user,
          workspace: patch.workspace,
          quotaStatus: patch.quotaStatus,
          needsOnboarding: !patch.user.workspace_id && patch.user.role !== 'super_admin',
        };
        saveAuthSession(next);
        return next;
      });
    },
    []
  );

  const handleEnterWorkspace = useCallback(
    (options?: LaunchIntent) => {
      if (options) {
        setLaunchIntent(options);
      }
      navigateTo('workspace');
    },
    [navigateTo]
  );

  const effectiveDomainConfig: DomainConfig = authSession?.workspace
    ? {
        ...domainConfig,
        workspaceName: authSession.workspace.name || domainConfig.workspaceName,
      }
    : domainConfig;

  const shouldShowOnboarding = Boolean(
    authSession &&
      authSession.user.role !== 'super_admin' &&
      (!authSession.user.workspace_id ||
        authSession.user.status === 'pending' ||
        authSession.workspace?.status === 'pending')
  );

  return (
    <>
      {view === 'landing' && (
        <LandingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onEnterWorkspace={handleEnterWorkspace}
          domainConfig={effectiveDomainConfig}
        />
      )}

      {view === 'workspace' && shouldShowOnboarding && authSession && (
        <WorkspaceOnboardingPage
          authSession={authSession}
          initialInviteCode={loadPendingInviteCode()}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSessionUpdated={(updated) => setAuthSession(updated)}
          onSignOut={handleSignOut}
          onNotify={notify}
        />
      )}

      {view === 'workspace' && !shouldShowOnboarding && (
        <WorkspaceApp
          theme={theme}
          onToggleTheme={toggleTheme}
          domainConfig={effectiveDomainConfig}
          authSession={authSession}
          onGoogleSignIn={handleGoogleSignIn}
          onSyncFromGoogleToken={handleSyncFromGoogleToken}
          onSignOut={handleSignOut}
          onUpdateAuthState={handleUpdateAuthState}
          onNavigateSuperAdmin={() => navigateTo('super-admin')}
          onNavigateWorkspaceAdmin={(wsId) => navigateTo('workspace-admin', wsId)}
          onSaveDomainConfig={handleSaveDomainConfig}
          onBackToLanding={() => navigateTo('landing')}
          onNotify={notify}
          launchIntent={launchIntent}
          onClearLaunchIntent={() => setLaunchIntent(null)}
        />
      )}

      {(view === 'privacy' || view === 'terms') && (
        <LegalPage
          page={view}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigate={(target) => navigateTo(target)}
        />
      )}

      {view === 'super-admin' && (
        <SuperAdminPage
          authSession={authSession}
          theme={theme}
          onToggleTheme={toggleTheme}
          onGoogleSignIn={handleGoogleSignIn}
          onNavigateWorkspace={() => navigateTo('workspace')}
          onNavigateWorkspaceAdmin={(wsId) => navigateTo('workspace-admin', wsId)}
          onNotify={notify}
        />
      )}

      {view === 'workspace-admin' && (
        <WorkspaceAdminPage
          authSession={authSession}
          targetWorkspaceId={adminTargetWorkspaceId}
          theme={theme}
          onToggleTheme={toggleTheme}
          onGoogleSignIn={handleGoogleSignIn}
          onUpdateAuthState={handleUpdateAuthState}
          onNavigateWorkspace={() => navigateTo('workspace')}
          onNavigateSuperAdmin={() => navigateTo('super-admin')}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
