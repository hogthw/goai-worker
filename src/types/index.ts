export type ProviderId = 'openai' | 'anthropic' | 'google' | 'openrouter' | 'custom';

export type OpenRouterTier = 'free' | 'budget' | 'premium';

export interface ModelConfig {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  badge?: string;
  tagline?: string;
  tier?: OpenRouterTier;
  contextWindow: string;
  /** USD per 1M input tokens */
  inputPricePer1M: number;
  /** USD per 1M output tokens */
  outputPricePer1M: number;
  description: string;
  accentColor: string;
}

export interface OpenRouterModelGroup {
  tier: OpenRouterTier;
  label: string;
  shortLabel: string;
  hint: string;
  models: ModelConfig[];
}

export interface ApiKeyConfig {
  openai: string;
  anthropic: string;
  google: string;
  openrouter: string;
  custom: {
    baseUrl: string;
    apiKey: string;
    modelId: string;
    label: string;
  };
}

export interface DomainConfig {
  mode: 'subdomain' | 'custom';
  subdomain: string;
  customDomain: string;
  workspaceName: string;
  accentTheme: 'indigo' | 'blue' | 'violet' | 'emerald';
  verified: boolean;
}

export interface AgentPreset {
  id: string;
  name: string;
  shortName: string;
  role: string;
  description: string;
  icon: string;
  color: string;
  systemPrompt: string;
  starterPrompts: string[];
}

export interface FileAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  content: string;
  estimatedTokens: number;
}

export interface MessageMetrics {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
  latencyMs: number;
}

export interface GoogleWorkspaceSession {
  accessToken: string;
  expiresAt: number;
  scope: string;
  enabled: boolean;
}

export interface CalendarEventActionPayload {
  action: 'create_calendar_event';
  summary: string;
  startDateTime: string;
  endDateTime: string;
  timeZone: string;
  description?: string;
  location?: string;
  attendees?: string[];
}

export interface GmailDraftActionPayload {
  action: 'create_gmail_draft';
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
}

export interface DriveSearchActionPayload {
  action: 'search_drive_files';
  query: string;
  maxResults?: number;
}

export interface GoogleDocActionPayload {
  action: 'create_google_doc';
  title: string;
  content: string;
}

export interface GoogleSheetActionPayload {
  action: 'create_google_sheet';
  title: string;
  sheetName?: string;
  headers?: string[];
  rows: string[][];
}

export interface GoogleTaskActionPayload {
  action: 'create_google_task';
  title: string;
  notes?: string;
  due?: string;
}

export type GoogleWorkspaceActionPayload =
  | CalendarEventActionPayload
  | GmailDraftActionPayload
  | DriveSearchActionPayload
  | GoogleDocActionPayload
  | GoogleSheetActionPayload
  | GoogleTaskActionPayload;

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  modifiedTime?: string;
  ownerName?: string;
}

export type WorkspaceActionKind =
  | 'calendar_event'
  | 'gmail_draft'
  | 'drive_search'
  | 'google_doc'
  | 'google_sheet'
  | 'google_task';

export interface WorkspaceActionResult {
  id: string;
  kind: WorkspaceActionKind;
  status: 'executing' | 'success' | 'error';
  // Calendar
  summary?: string;
  startDateTime?: string;
  endDateTime?: string;
  timeZone?: string;
  location?: string;
  description?: string;
  attendees?: string[];
  // Gmail
  to?: string[];
  cc?: string[];
  subject?: string;
  body?: string;
  composeUrl?: string;
  // Drive search
  searchQuery?: string;
  files?: DriveFileItem[];
  // Docs / Sheets / Tasks
  title?: string;
  contentPreview?: string;
  sheetName?: string;
  sheetHeaders?: string[];
  sheetRows?: string[][];
  rowCount?: number;
  columnCount?: number;
  notes?: string;
  due?: string;
  // Shared
  externalUrl?: string;
  resourceId?: string;
  errorMessage?: string;
  needsReconnect?: boolean;
}

export interface AssistantResponse {
  id: string;
  modelId: string;
  modelName: string;
  provider: ProviderId;
  content: string;
  status: 'loading' | 'streaming' | 'done' | 'error';
  errorMessage?: string;
  metrics?: MessageMetrics;
  workspaceActions?: WorkspaceActionResult[];
}

export interface ChatTurn {
  id: string;
  createdAt: number;
  userMessage: string;
  attachments?: FileAttachment[];
  /** 1 response in Single Mode, 2 responses in Split View Mode */
  responses: AssistantResponse[];
  isSplit: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  agentId: string;
  createdAt: number;
  updatedAt: number;
  primaryModelId: string;
  secondaryModelId: string;
  isSplitMode: boolean;
  temperature: number;
  customSystemPrompt?: string;
  turns: ChatTurn[];
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export type AppView =
  | 'landing'
  | 'workspace'
  | 'super-admin'
  | 'workspace-admin'
  | 'privacy'
  | 'terms';

export type UserRole = 'super_admin' | 'workspace_admin' | 'member';
export type UserStatus = 'active' | 'pending';
export type WorkspaceStatus = 'active' | 'pending' | 'locked';
export type TokenPackageId = 'starter' | 'business' | 'enterprise';

export interface GuestUsageState {
  tokens_used: number;
  limit: number;
  remaining: number;
  last_reset_date?: string;
}

export interface BackendUser {
  id: string;
  email: string;
  name: string;
  picture: string;
  role: UserRole;
  status: UserStatus;
  workspace_id: string | null;
  token_limit: number;
  tokens_used: number;
  created_at?: string;
}

export interface BackendWorkspace {
  id: string;
  name: string;
  slug?: string;
  domain: string;
  invite_code: string;
  has_custom_openrouter_key?: boolean;
  custom_openrouter_key_masked?: string;
  is_locked: boolean;
  status: WorkspaceStatus;
  total_token_quota: number;
  tokens_used: number;
  created_at?: string;
}

export interface QuotaStatus {
  allowed: boolean;
  reason?: string;
  userRemaining: number;
  workspaceRemaining: number;
}

export interface AuthSession {
  sessionToken: string;
  user: BackendUser;
  workspace: BackendWorkspace | null;
  quotaStatus: QuotaStatus;
  needsOnboarding?: boolean;
  joinedViaInvite?: boolean;
}

export interface PublicWorkspaceSearchItem {
  id: string;
  name: string;
  domain: string;
  member_count: number;
}

export interface SuperAdminWorkspaceItem extends BackendWorkspace {
  member_count: number;
  pending_member_count?: number;
  allocated_tokens: number;
  admin_emails: string[];
}

export interface SuperAdminSummary {
  total_workspaces: number;
  active_workspaces: number;
  pending_workspaces?: number;
  locked_workspaces: number;
  total_members: number;
  total_quota: number;
  total_tokens_used: number;
}

export interface WorkspaceMembersResponse {
  workspace: BackendWorkspace;
  members: BackendUser[];
  pending_members: BackendUser[];
  allocated_tokens: number;
  remaining_allocatable_tokens: number;
}
