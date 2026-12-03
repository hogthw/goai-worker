import { ApiKeyConfig, Conversation, DomainConfig } from '../types';

const STORAGE_KEYS = {
  API_KEYS: 'novaai_byok_keys_v1',
  CONVERSATIONS: 'novaai_conversations_v1',
  DOMAIN: 'novaai_domain_config_v1',
  THEME: 'novaai_theme_v1',
  DEMO_MODE: 'novaai_demo_mode_v1',
};

export const DEFAULT_API_KEYS: ApiKeyConfig = {
  openai: '',
  anthropic: '',
  google: '',
  openrouter: '',
  custom: {
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    modelId: 'deepseek-chat',
    label: 'DeepSeek Direct',
  },
};

export const DEFAULT_DOMAIN_CONFIG: DomainConfig = {
  mode: 'subdomain',
  subdomain: '',
  customDomain: '',
  workspaceName: 'GOAI WORKER',
  accentTheme: 'indigo',
  verified: true,
};

export function loadApiKeys(): ApiKeyConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.API_KEYS);
    if (!raw) return DEFAULT_API_KEYS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_API_KEYS,
      ...parsed,
      custom: {
        ...DEFAULT_API_KEYS.custom,
        ...(parsed.custom || {}),
      },
    };
  } catch {
    return DEFAULT_API_KEYS;
  }
}

export function saveApiKeys(keys: ApiKeyConfig): void {
  localStorage.setItem(STORAGE_KEYS.API_KEYS, JSON.stringify(keys));
}

export function hasAnyConfiguredKey(keys: ApiKeyConfig): boolean {
  return Boolean(
    keys.openai.trim() ||
      keys.anthropic.trim() ||
      keys.google.trim() ||
      keys.openrouter.trim() ||
      (keys.custom.baseUrl.trim() && keys.custom.apiKey.trim())
  );
}

export function countConfiguredKeys(keys: ApiKeyConfig): number {
  let count = 0;
  if (keys.openai.trim()) count++;
  if (keys.anthropic.trim()) count++;
  if (keys.google.trim()) count++;
  if (keys.openrouter.trim()) count++;
  if (keys.custom.baseUrl.trim() && keys.custom.apiKey.trim()) count++;
  return count;
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
  } catch {
    // Handle storage quota gracefully
  }
}

export function loadDomainConfig(): DomainConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DOMAIN);
    if (!raw) return DEFAULT_DOMAIN_CONFIG;
    return { ...DEFAULT_DOMAIN_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_DOMAIN_CONFIG;
  }
}

export function saveDomainConfig(config: DomainConfig): void {
  localStorage.setItem(STORAGE_KEYS.DOMAIN, JSON.stringify(config));
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

export function loadDemoMode(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.DEMO_MODE);
    if (saved === null) return true; // Default enabled when no keys so instant test works smoothly
    return saved === 'true';
  } catch {
    return true;
  }
}

export function saveDemoMode(enabled: boolean): void {
  localStorage.setItem(STORAGE_KEYS.DEMO_MODE, String(enabled));
}

export function clearAllLocalData(): void {
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
}
