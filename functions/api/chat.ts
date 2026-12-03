import { PagesContext, UserRecord, WorkspaceRecord } from '../_shared/types';
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
} from '../_shared/auth';
import {
  ensureDefaultWorkspace,
  ensureSchemaAndProfile,
  evaluateQuotaStatus,
  getClientIp,
  getOrResetGuestUsage,
  getUserByEmail,
  getWorkspaceById,
  getWorkspaceCustomOpenRouterKey,
  GUEST_DAILY_LIMIT,
  incrementGuestUsage,
} from '../_shared/db';

export { onRequestGet } from './chat/track-usage';

interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function estimateTokensServer(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.4));
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const profile = await ensureSchemaAndProfile(env.DB);
    const body = (await request.json().catch(() => null)) as {
      model?: string;
      messages?: ChatMessageInput[];
      temperature?: number;
      plugin_used?: string | null;
    } | null;

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      return errorResponse('Thiếu nội dung tin nhắn (messages) hợp lệ.', 400);
    }

    const modelId = (body.model || 'openrouter/auto').trim() || 'openrouter/auto';
    const temperature =
      typeof body.temperature === 'number' && !Number.isNaN(body.temperature)
        ? Math.min(2, Math.max(0, body.temperature))
        : 0.7;
    const pluginUsed = body.plugin_used ? String(body.plugin_used).trim().slice(0, 120) : null;

    const user: UserRecord | null = await authenticateRequest(request, env);
    let workspace: WorkspaceRecord | null = null;
    let activeOpenRouterKey = '';
    let usingCustomKey = false;
    const clientIp = getClientIp(request);

    if (!user) {
      // 1. Guest User -> Strict IP daily limit (5,000 tokens/day) + system OPENROUTER_API_KEY
      const guest = await getOrResetGuestUsage(env.DB, profile, clientIp);
      if (guest.tokens_used >= GUEST_DAILY_LIMIT) {
        return jsonResponse(
          {
            error: 'GUEST_LIMIT_EXCEEDED',
            message: `Bạn đã dùng hết ${GUEST_DAILY_LIMIT.toLocaleString()} tokens dùng thử miễn phí hôm nay. Đăng nhập Google để nhận gói Token trải nghiệm lớn hơn (100.000 – 200.000 tokens miễn phí)!`,
            isGuest: true,
            tokens_used: guest.tokens_used,
            limit: GUEST_DAILY_LIMIT,
            remaining: 0,
          },
          403
        );
      }

      activeOpenRouterKey = (env.OPENROUTER_API_KEY || '').trim();
      if (!activeOpenRouterKey) {
        return jsonResponse(
          {
            error: 'MISSING_OPENROUTER_KEY',
            message:
              'Hệ thống chưa cấu hình OPENROUTER_API_KEY mặc định. Vui lòng đăng nhập Google để kết nối OpenRouter API Key riêng của Workspace.',
            isGuest: true,
          },
          400
        );
      }
    } else {
      // 2. Logged-in Google User -> Prioritize Workspace custom_openrouter_key
      workspace = user.workspace_id
        ? await getWorkspaceById(env.DB, user.workspace_id)
        : user.role === 'super_admin'
        ? await ensureDefaultWorkspace(env.DB, profile)
        : null;

      if (!workspace) {
        return jsonResponse(
          {
            error: 'NO_WORKSPACE',
            message: 'Tài khoản chưa thuộc Workspace nào. Vui lòng tạo hoặc gia nhập Workspace.',
          },
          403
        );
      }

      if (workspace.status === 'pending' && user.role !== 'super_admin') {
        return jsonResponse(
          {
            error: 'WORKSPACE_PENDING',
            message: `Workspace "${workspace.name}" đang chờ Super Admin duyệt kích hoạt.`,
            user,
            workspace,
          },
          403
        );
      }

      if (user.status === 'pending' && user.role !== 'super_admin') {
        return jsonResponse(
          {
            error: 'USER_PENDING',
            message: `Yêu cầu gia nhập Workspace "${workspace.name}" của bạn đang chờ Workspace Admin duyệt.`,
            user,
            workspace,
          },
          403
        );
      }

      if (workspace.is_locked && user.role !== 'super_admin') {
        return jsonResponse(
          {
            error: 'WORKSPACE_LOCKED',
            message: `Workspace "${workspace.name}" hiện đang bị khóa. Vui lòng liên hệ quản trị viên.`,
            user,
            workspace,
          },
          403
        );
      }

      // Priority 1: Workspace custom_openrouter_key (or user-provided X-OpenRouter-Key header) -> Unlimited (skip system quota)
      const headerCustomKey = (request.headers.get('X-OpenRouter-Key') || '').trim();
      const workspaceCustomKey = await getWorkspaceCustomOpenRouterKey(env.DB, workspace.id);
      const resolvedCustomKey =
        workspaceCustomKey || (headerCustomKey.startsWith('sk-or-') ? headerCustomKey : '');

      if (resolvedCustomKey) {
        // BYOK key: bypass system quota completely
        activeOpenRouterKey = resolvedCustomKey;
        usingCustomKey = true;
      } else {
        // Priority 2 & 3: Use system OPENROUTER_API_KEY and enforce free trial token quota (200,000 tokens)
        const quotaStatus = evaluateQuotaStatus(user, workspace);
        if (!quotaStatus.allowed) {
          return jsonResponse(
            {
              error: quotaStatus.code || 'QUOTA_EXCEEDED',
              message:
                quotaStatus.reason ||
                'Bạn đã dùng hết gói Token miễn phí trải nghiệm. Hãy gắn OpenRouter API Key của riêng bạn (BYOK) để tiếp tục sử dụng không giới hạn.',
              user,
              workspace,
              quotaStatus,
            },
            403
          );
        }

        activeOpenRouterKey = (env.OPENROUTER_API_KEY || '').trim();
        if (!activeOpenRouterKey) {
          return jsonResponse(
            {
              error: 'MISSING_OPENROUTER_KEY',
              message:
                'Chưa cấu hình OpenRouter API Key trên hệ thống. Hãy gắn OpenRouter API Key riêng của bạn (BYOK) để sử dụng ngay không giới hạn.',
              user,
              workspace,
              quotaStatus,
            },
            400
          );
        }
      }
    }

    // Call OpenRouter Chat Completions API (Streaming)
    const origin = (env.APP_URL || '').trim() || new URL(request.url).origin;
    const upstreamRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${activeOpenRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': origin,
        'X-Title': 'GOAI WORKER',
      },
      body: JSON.stringify({
        model: modelId,
        messages: body.messages,
        temperature,
        stream: true,
        stream_options: { include_usage: true },
      }),
    });

    if (!upstreamRes.ok || !upstreamRes.body) {
      const errJson = (await upstreamRes.json().catch(() => ({}))) as {
        error?: { message?: string; code?: number };
      };
      const upstreamMsg =
        errJson?.error?.message || `OpenRouter trả về lỗi HTTP ${upstreamRes.status}`;
      const friendlyMsg =
        upstreamRes.status === 401 || upstreamRes.status === 402
          ? usingCustomKey
            ? `OpenRouter API Key của Workspace không hợp lệ hoặc hết số dư (${upstreamMsg}). Vui lòng kiểm tra lại Key.`
            : `OpenRouter API Key hệ thống gặp lỗi xác thực hoặc hết số dư (${upstreamMsg}). Hãy kết nối OpenRouter API Key riêng của Workspace.`
          : upstreamMsg;

      return jsonResponse(
        {
          error:
            upstreamRes.status === 401 || upstreamRes.status === 402
              ? 'OPENROUTER_KEY_ERROR'
              : 'OPENROUTER_UPSTREAM_ERROR',
          message: friendlyMsg,
        },
        upstreamRes.status >= 400 && upstreamRes.status < 600 ? upstreamRes.status : 502
      );
    }

    const inputText = body.messages.map((m) => m.content).join('\n');
    const estimatedInputTokens = estimateTokensServer(inputText);

    const decoder = new TextDecoder('utf-8');
    const encoder = new TextEncoder();
    let sseBuffer = '';
    let accumulatedContent = '';
    let exactPromptTokens: number | null = null;
    let exactCompletionTokens: number | null = null;
    let exactTotalTokens: number | null = null;

    const transform = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        // Forward upstream SSE chunk immediately to the client
        controller.enqueue(chunk);

        sseBuffer += decoder.decode(chunk, { stream: true });
        const lines = sseBuffer.split('\n');
        sseBuffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (!dataStr || dataStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(dataStr) as {
              choices?: Array<{ delta?: { content?: string } }>;
              usage?: {
                prompt_tokens?: number;
                completion_tokens?: number;
                total_tokens?: number;
              };
            };
            const delta = parsed?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta.length > 0) {
              accumulatedContent += delta;
            }
            if (parsed?.usage) {
              if (typeof parsed.usage.prompt_tokens === 'number') {
                exactPromptTokens = parsed.usage.prompt_tokens;
              }
              if (typeof parsed.usage.completion_tokens === 'number') {
                exactCompletionTokens = parsed.usage.completion_tokens;
              }
              if (typeof parsed.usage.total_tokens === 'number') {
                exactTotalTokens = parsed.usage.total_tokens;
              }
            }
          } catch {
            // Ignore partial SSE JSON
          }
        }
      },

      async flush(controller) {
        const inputTokens = exactPromptTokens ?? estimatedInputTokens;
        const outputTokens = exactCompletionTokens ?? estimateTokensServer(accumulatedContent);
        const totalTokens = exactTotalTokens ?? inputTokens + outputTokens;

        try {
          if (!user) {
            const updatedGuest = await incrementGuestUsage(
              env.DB,
              profile,
              clientIp,
              totalTokens
            );
            const remaining = Math.max(0, GUEST_DAILY_LIMIT - updatedGuest.tokens_used);
            const metaPayload = {
              isGuest: true,
              usingCustomKey: false,
              usage: { inputTokens, outputTokens, totalTokens },
              guestUsage: {
                tokens_used: updatedGuest.tokens_used,
                limit: GUEST_DAILY_LIMIT,
                remaining,
                last_reset_date: updatedGuest.last_reset_date,
              },
              exceeded: updatedGuest.tokens_used >= GUEST_DAILY_LIMIT,
            };
            controller.enqueue(
              encoder.encode(`\nevent: goai_meta\ndata: ${JSON.stringify(metaPayload)}\n\n`)
            );
          } else if (workspace) {
            const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const cols: string[] = [];
            const vals: unknown[] = [];

            if (profile.usageLogCols.has('id')) {
              cols.push('id');
              vals.push(logId);
            }
            if (profile.usageLogCols.has('user_id')) {
              cols.push('user_id');
              vals.push(user.id);
            }
            if (profile.usageLogCols.has('user_email')) {
              cols.push('user_email');
              vals.push(user.email);
            }
            if (profile.usageLogCols.has('workspace_id')) {
              cols.push('workspace_id');
              vals.push(workspace.id);
            }
            if (profile.usageLogCols.has('model')) {
              cols.push('model');
              vals.push(modelId);
            }
            if (profile.usageLogCols.has('prompt_tokens')) {
              cols.push('prompt_tokens');
              vals.push(inputTokens);
            }
            if (profile.usageLogCols.has('completion_tokens')) {
              cols.push('completion_tokens');
              vals.push(outputTokens);
            }
            if (profile.usageLogCols.has('total_tokens')) {
              cols.push('total_tokens');
              vals.push(totalTokens);
            }
            if (profile.usageLogCols.has('plugin_used')) {
              cols.push('plugin_used');
              vals.push(pluginUsed);
            }

            const statements = [];
            if (cols.length > 0) {
              const placeholders = cols.map(() => '?').join(', ');
              statements.push(
                env.DB
                  .prepare(`INSERT INTO usage_logs (${cols.join(', ')}) VALUES (${placeholders})`)
                  .bind(...vals)
              );
            }
            // Only deduct from free trial quota counters when using system key (BYOK does not burn free quota)
            if (totalTokens > 0 && !usingCustomKey) {
              const userSql = profile.userCols.has('updated_at')
                ? "UPDATE users SET tokens_used = COALESCE(tokens_used, 0) + ?, updated_at = datetime('now') WHERE id = ?"
                : 'UPDATE users SET tokens_used = COALESCE(tokens_used, 0) + ? WHERE id = ?';
              statements.push(env.DB.prepare(userSql).bind(totalTokens, user.id));

              const wsSql = profile.workspaceCols.has('updated_at')
                ? "UPDATE workspaces SET tokens_used = COALESCE(tokens_used, 0) + ?, updated_at = datetime('now') WHERE id = ?"
                : 'UPDATE workspaces SET tokens_used = COALESCE(tokens_used, 0) + ? WHERE id = ?';
              statements.push(env.DB.prepare(wsSql).bind(totalTokens, workspace.id));
            }
            if (statements.length > 0) {
              await env.DB.batch(statements);
            }

            const updatedUser = (await getUserByEmail(env.DB, user.email)) || user;
            const updatedWorkspace = (await getWorkspaceById(env.DB, workspace.id)) || workspace;
            const quotaStatus = evaluateQuotaStatus(updatedUser, updatedWorkspace);

            const metaPayload = {
              isGuest: false,
              usingCustomKey,
              usage: { inputTokens, outputTokens, totalTokens },
              user: updatedUser,
              workspace: updatedWorkspace,
              quotaStatus,
            };
            controller.enqueue(
              encoder.encode(`\nevent: goai_meta\ndata: ${JSON.stringify(metaPayload)}\n\n`)
            );
          }
        } catch (trackErr) {
          console.error('[Chat Usage Tracking Error]', trackErr);
        }
      },
    });

    const readable = upstreamRes.body.pipeThrough(transform);
    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi gọi OpenRouter.';
    return errorResponse(msg, 500);
  }
}
