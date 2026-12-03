import {
  BackendUser,
  BackendWorkspace,
  GuestUsageState,
  MessageMetrics,
  ModelConfig,
  OpenRouterModelGroup,
  QuotaStatus,
} from '../types';

export const DEFAULT_OPENROUTER_MODEL_ID = 'openrouter/auto';

export const OPENROUTER_MODEL_GROUPS: OpenRouterModelGroup[] = [
  {
    tier: 'free',
    label: 'Nhóm Miễn phí (0đ)',
    shortLabel: 'Miễn phí',
    hint: 'Miễn phí hoàn toàn qua OpenRouter',
    models: [
      {
        id: 'openrouter/auto',
        name: 'OpenRouter Free',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Mặc định',
        tagline: 'Tự động chọn model tối ưu nhất',
        tier: 'free',
        contextWindow: 'Auto',
        inputPricePer1M: 0,
        outputPricePer1M: 0,
        description: 'Tự động điều hướng tới mô hình tối ưu nhất trên OpenRouter.',
        accentColor: '#10b981',
      },
      {
        id: 'google/gemma-4-31b-it:free',
        name: 'Gemma 4 31B',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Miễn phí',
        tagline: 'Mượt tiếng Việt & Miễn phí',
        tier: 'free',
        contextWindow: '128K',
        inputPricePer1M: 0,
        outputPricePer1M: 0,
        description: 'Mô hình mở thế hệ mới của Google, xử lý tiếng Việt mượt mà.',
        accentColor: '#10b981',
      },
      {
        id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
        name: 'Nemotron 3 Ultra',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Miễn phí',
        tagline: 'Suy luận mạnh & Miễn phí',
        tier: 'free',
        contextWindow: '128K',
        inputPricePer1M: 0,
        outputPricePer1M: 0,
        description: 'Mô hình chuyên suy luận phức tạp và lập trình.',
        accentColor: '#059669',
      },
      {
        id: 'baidu/ernie-5.5-flash-preview:free',
        name: 'ERNIE 5.5 Flash',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Miễn phí',
        tagline: 'Phản hồi nhanh & Miễn phí',
        tier: 'free',
        contextWindow: '128K',
        inputPricePer1M: 0,
        outputPricePer1M: 0,
        description: 'Phản hồi cực nhanh cho hỏi đáp, dịch thuật và tóm tắt hằng ngày.',
        accentColor: '#14b8a6',
      },
    ],
  },
  {
    tier: 'budget',
    label: 'Nhóm Tiết kiệm',
    shortLabel: 'Tiết kiệm',
    hint: 'Nhanh & tiết kiệm cho công việc hằng ngày',
    models: [
      {
        id: 'openai/gpt-4o-mini',
        name: 'GPT-4o mini',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Tiết kiệm',
        tagline: 'Nhanh & Gọn nhẹ',
        tier: 'budget',
        contextWindow: '128K',
        inputPricePer1M: 0.15,
        outputPricePer1M: 0.6,
        description: 'Nhanh, ổn định và tiết kiệm cho tác vụ văn phòng hằng ngày.',
        accentColor: '#0284c7',
      },
      {
        id: 'google/gemini-2.5-flash',
        name: 'Gemini 2.5 Flash',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Tiết kiệm',
        tagline: 'Nhanh & Tiết kiệm',
        tier: 'budget',
        contextWindow: '1M',
        inputPricePer1M: 0.15,
        outputPricePer1M: 0.6,
        description: 'Tốc độ cao và xử lý tiếng Việt mượt mà.',
        accentColor: '#2563eb',
      },
      {
        id: 'deepseek/deepseek-chat',
        name: 'DeepSeek Chat',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Tiết kiệm',
        tagline: 'Lập trình & Logic tối ưu',
        tier: 'budget',
        contextWindow: '128K',
        inputPricePer1M: 0.27,
        outputPricePer1M: 1.1,
        description: 'Đa năng, mạnh về lập trình và phân tích logic.',
        accentColor: '#4f46e5',
      },
    ],
  },
  {
    tier: 'premium',
    label: 'Nhóm Cao cấp',
    shortLabel: 'Cao cấp',
    hint: 'Mô hình hàng đầu cho tác vụ phức tạp',
    models: [
      {
        id: 'anthropic/claude-3-7-sonnet',
        name: 'Claude 3.7 Sonnet',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Cao cấp',
        tagline: 'Suy luận & Viết chuyên sâu',
        tier: 'premium',
        contextWindow: '200K',
        inputPricePer1M: 3.0,
        outputPricePer1M: 15.0,
        description: 'Vượt trội về lập trình sạch và văn phong chuyên sâu.',
        accentColor: '#7c3aed',
      },
      {
        id: 'openai/gpt-4o',
        name: 'GPT-4o',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Cao cấp',
        tagline: 'Thông minh & Toàn diện',
        tier: 'premium',
        contextWindow: '128K',
        inputPricePer1M: 2.5,
        outputPricePer1M: 10.0,
        description: 'Mô hình toàn diện, cân bằng giữa suy luận và độ ổn định.',
        accentColor: '#6d28d9',
      },
      {
        id: 'google/gemini-2.5-pro',
        name: 'Gemini 2.5 Pro',
        provider: 'openrouter',
        providerLabel: 'OpenRouter',
        badge: 'Cao cấp',
        tagline: 'Phân tích sâu & Tài liệu dài',
        tier: 'premium',
        contextWindow: '1M',
        inputPricePer1M: 1.25,
        outputPricePer1M: 10.0,
        description: 'Phân tích tài liệu dài và suy luận chuyên sâu hàng đầu.',
        accentColor: '#8b5cf6',
      },
    ],
  },
];

export const OPENROUTER_DEFAULT_MODELS: ModelConfig[] = OPENROUTER_MODEL_GROUPS.flatMap(
  (group) => group.models
);

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.4));
}

export function calculateCostUsd(
  model: ModelConfig,
  inputTokens: number,
  outputTokens: number
): number {
  const inputCost = (inputTokens / 1_000_000) * model.inputPricePer1M;
  const outputCost = (outputTokens / 1_000_000) * model.outputPricePer1M;
  return inputCost + outputCost;
}

export interface ChatHistoryMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface StreamCompletionParams {
  model: ModelConfig;
  messages: ChatHistoryMessage[];
  temperature: number;
  sessionToken?: string | null;
  pluginUsed?: string | null;
  signal?: AbortSignal;
  onChunk: (delta: string, accumulated: string) => void;
}

export interface StreamCompletionMeta {
  isGuest?: boolean;
  usingCustomKey?: boolean;
  exceeded?: boolean;
  guestUsage?: GuestUsageState;
  user?: BackendUser;
  workspace?: BackendWorkspace | null;
  quotaStatus?: QuotaStatus;
}

export interface StreamCompletionResult {
  content: string;
  metrics: MessageMetrics;
  meta?: StreamCompletionMeta;
}

export class ChatApiError extends Error {
  code: string;
  status: number;
  guestUsage?: GuestUsageState;
  user?: BackendUser;
  workspace?: BackendWorkspace | null;
  quotaStatus?: QuotaStatus;

  constructor(
    message: string,
    opts: {
      code: string;
      status: number;
      guestUsage?: GuestUsageState;
      user?: BackendUser;
      workspace?: BackendWorkspace | null;
      quotaStatus?: QuotaStatus;
    }
  ) {
    super(message);
    this.name = 'ChatApiError';
    this.code = opts.code;
    this.status = opts.status;
    this.guestUsage = opts.guestUsage;
    this.user = opts.user;
    this.workspace = opts.workspace;
    this.quotaStatus = opts.quotaStatus;
  }
}

function getInputText(messages: ChatHistoryMessage[]): string {
  return messages.map((m) => m.content).join('\n');
}

/**
 * Always calls the real backend endpoint POST /api/chat (Cloudflare Pages Function -> OpenRouter).
 * Zero Demo/Mock fallback — surfaces clear errors when unconfigured or quota exceeded.
 */
export async function streamCompletion(
  params: StreamCompletionParams
): Promise<StreamCompletionResult> {
  const started = performance.now();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (params.sessionToken) {
    headers.Authorization = `Bearer ${params.sessionToken}`;
  }

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers,
    signal: params.signal,
    body: JSON.stringify({
      model: params.model.id || DEFAULT_OPENROUTER_MODEL_ID,
      messages: params.messages,
      temperature: params.temperature,
      plugin_used: params.pluginUsed || null,
    }),
  });

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const errData = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const code = String(errData.error || `HTTP_${res.status}`);
      const msg = String(
        errData.message || errData.error || `Backend /api/chat trả về lỗi HTTP ${res.status}.`
      );
      const guestUsage: GuestUsageState | undefined =
        errData.isGuest && typeof errData.tokens_used === 'number'
          ? {
              tokens_used: Number(errData.tokens_used),
              limit: Number(errData.limit ?? 5000),
              remaining: Number(errData.remaining ?? 0),
            }
          : undefined;

      throw new ChatApiError(msg, {
        code,
        status: res.status,
        guestUsage,
        user: errData.user as BackendUser | undefined,
        workspace: (errData.workspace as BackendWorkspace | null | undefined) ?? undefined,
        quotaStatus: errData.quotaStatus as QuotaStatus | undefined,
      });
    }

    throw new ChatApiError(
      `Không thể kết nối tới Backend API (/api/chat — HTTP ${res.status}). Hãy đảm bảo ứng dụng đang chạy trên Cloudflare Pages hoặc wrangler pages dev.`,
      { code: 'BACKEND_UNAVAILABLE', status: res.status }
    );
  }

  if (!contentType.includes('text/event-stream')) {
    throw new ChatApiError(
      'Endpoint /api/chat chưa hoạt động (đang chạy Vite thuần không có Cloudflare Pages Functions). Hãy chạy qua wrangler pages dev hoặc deploy lên Cloudflare Pages.',
      { code: 'BACKEND_UNAVAILABLE', status: 503 }
    );
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new ChatApiError('Trình duyệt không hỗ trợ streaming response.', {
      code: 'STREAM_UNSUPPORTED',
      status: 500,
    });
  }

  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulated = '';
  let currentEvent: string | null = null;
  let exactInputTokens: number | null = null;
  let exactOutputTokens: number | null = null;
  let serverMeta: StreamCompletionMeta | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        currentEvent = null;
        continue;
      }
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (!line.startsWith('data:')) continue;
      const dataStr = line.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;

      try {
        const parsed = JSON.parse(dataStr) as Record<string, unknown>;

        if (currentEvent === 'goai_meta') {
          const usage = parsed.usage as
            | { inputTokens?: number; outputTokens?: number }
            | undefined;
          if (usage?.inputTokens !== undefined) exactInputTokens = usage.inputTokens;
          if (usage?.outputTokens !== undefined) exactOutputTokens = usage.outputTokens;
          serverMeta = {
            isGuest: Boolean(parsed.isGuest),
            usingCustomKey: Boolean(parsed.usingCustomKey),
            exceeded: Boolean(parsed.exceeded),
            guestUsage: parsed.guestUsage as GuestUsageState | undefined,
            user: parsed.user as BackendUser | undefined,
            workspace: (parsed.workspace as BackendWorkspace | null | undefined) ?? undefined,
            quotaStatus: parsed.quotaStatus as QuotaStatus | undefined,
          };
          continue;
        }

        const choices = parsed.choices as
          | Array<{ delta?: { content?: string } }>
          | undefined;
        const delta = choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta.length > 0) {
          accumulated += delta;
          params.onChunk(delta, accumulated);
        }

        const usage = parsed.usage as
          | { prompt_tokens?: number; completion_tokens?: number }
          | undefined;
        if (usage) {
          if (typeof usage.prompt_tokens === 'number') exactInputTokens = usage.prompt_tokens;
          if (typeof usage.completion_tokens === 'number') {
            exactOutputTokens = usage.completion_tokens;
          }
        }
      } catch {
        // Ignore partial SSE JSON chunk
      }
    }
  }

  const latencyMs = Math.round(performance.now() - started);
  const inputTokens = exactInputTokens ?? estimateTokens(getInputText(params.messages));
  const outputTokens = exactOutputTokens ?? estimateTokens(accumulated);
  const costUsd = calculateCostUsd(params.model, inputTokens, outputTokens);

  return {
    content: accumulated,
    metrics: {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      costUsd,
      latencyMs,
    },
    meta: serverMeta,
  };
}
