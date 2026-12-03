export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: boolean }>;
  run(): Promise<{ success: boolean; meta: Record<string, unknown> }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
  exec(query: string): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  AUTH_SECRET?: string;
  OPENROUTER_API_KEY?: string;
  GAS_EMAIL_WEBHOOK_URL?: string;
  APP_URL?: string;
}

export interface PagesContext {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  next: () => Promise<Response>;
}

export type UserRole = 'super_admin' | 'workspace_admin' | 'member';
export type UserStatus = 'active' | 'pending';
export type WorkspaceStatus = 'active' | 'pending' | 'locked';
export type TokenPackageId = 'starter' | 'business' | 'enterprise';

export interface WorkspaceRecord {
  id: string;
  name: string;
  slug: string;
  domain: string;
  invite_code: string;
  has_custom_openrouter_key: boolean;
  custom_openrouter_key_masked: string;
  is_locked: boolean;
  status: WorkspaceStatus;
  total_token_quota: number;
  tokens_used: number;
  created_at: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  picture: string;
  role: UserRole;
  status: UserStatus;
  workspace_id: string | null;
  token_limit: number;
  tokens_used: number;
  created_at: string;
}

export interface GuestUsageRecord {
  ip_address: string;
  tokens_used: number;
  last_reset_date: string;
}
