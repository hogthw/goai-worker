import { PagesContext } from '../../_shared/types';
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
} from '../../_shared/auth';
import {
  ensureDefaultWorkspace,
  ensureSchemaAndProfile,
  evaluateQuotaStatus,
  getClientIp,
  getOrResetGuestUsage,
  getUserByEmail,
  getWorkspaceById,
  GUEST_DAILY_LIMIT,
  incrementGuestUsage,
} from '../../_shared/db';

/**
 * GET /api/chat/track-usage (and GET /api/chat)
 * Pre-chat real-time quota check for both Guest (IP daily 5,000 limit) and Logged-in User (D1 quotas).
 */
export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const profile = await ensureSchemaAndProfile(env.DB);
    const user = await authenticateRequest(request, env);

    // 1. Guest flow (unauthenticated -> IP-based daily 5,000 token limit)
    if (!user) {
      const ip = getClientIp(request);
      const guest = await getOrResetGuestUsage(env.DB, profile, ip);
      const remaining = Math.max(0, GUEST_DAILY_LIMIT - guest.tokens_used);

      if (guest.tokens_used >= GUEST_DAILY_LIMIT) {
        return jsonResponse(
          {
            error: 'GUEST_LIMIT_EXCEEDED',
            message: `Bạn đã dùng hết ${GUEST_DAILY_LIMIT.toLocaleString()} tokens dùng thử miễn phí hôm nay. Đăng nhập Google để nhận gói Token trải nghiệm lớn hơn (100.000 – 200.000 tokens miễn phí)!`,
            allowed: false,
            isGuest: true,
            tokens_used: guest.tokens_used,
            limit: GUEST_DAILY_LIMIT,
            remaining: 0,
            last_reset_date: guest.last_reset_date,
          },
          403
        );
      }

      return jsonResponse({
        allowed: true,
        isGuest: true,
        tokens_used: guest.tokens_used,
        limit: GUEST_DAILY_LIMIT,
        remaining,
        last_reset_date: guest.last_reset_date,
      });
    }

    // 2. Authenticated Google User flow
    const workspace = user.workspace_id
      ? await getWorkspaceById(env.DB, user.workspace_id)
      : user.role === 'super_admin'
      ? await ensureDefaultWorkspace(env.DB, profile)
      : null;

    const quotaStatus = evaluateQuotaStatus(user, workspace);

    if (!quotaStatus.allowed) {
      const errorCode =
        quotaStatus.code === 'QUOTA_EXCEEDED'
          ? 'QUOTA_EXCEEDED'
          : quotaStatus.code || 'WORKSPACE_INACTIVE';
      return jsonResponse(
        {
          error: errorCode,
          message: quotaStatus.reason,
          isGuest: false,
          ...quotaStatus,
          user,
          workspace,
        },
        403
      );
    }

    return jsonResponse({
      isGuest: false,
      ...quotaStatus,
      user,
      workspace,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kiểm tra hạn mức token.';
    return errorResponse(msg, 500);
  }
}

/**
 * POST /api/chat/track-usage (and POST /api/chat)
 * Tracks token usage into guest_usage (for Guest IP) or usage_logs + users + workspaces (for Google user).
 */
export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const profile = await ensureSchemaAndProfile(env.DB);
    const body = (await request.json().catch(() => null)) as {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
      model?: string;
      plugin_used?: string | null;
    } | null;

    if (!body) return errorResponse('Dữ liệu thống kê token không hợp lệ.', 400);

    const promptTokens = Math.max(0, Math.round(Number(body.prompt_tokens ?? 0)));
    const completionTokens = Math.max(0, Math.round(Number(body.completion_tokens ?? 0)));
    const totalTokens =
      body.total_tokens !== undefined
        ? Math.max(0, Math.round(Number(body.total_tokens)))
        : promptTokens + completionTokens;

    const user = await authenticateRequest(request, env);

    // 1. Guest usage tracking by CF-Connecting-IP
    if (!user) {
      const ip = getClientIp(request);
      const before = await getOrResetGuestUsage(env.DB, profile, ip);

      if (before.tokens_used >= GUEST_DAILY_LIMIT) {
        return jsonResponse(
          {
            error: 'GUEST_LIMIT_EXCEEDED',
            message: `Bạn đã dùng hết ${GUEST_DAILY_LIMIT.toLocaleString()} tokens dùng thử miễn phí hôm nay.`,
            isGuest: true,
            tokens_used: before.tokens_used,
            limit: GUEST_DAILY_LIMIT,
            remaining: 0,
          },
          403
        );
      }

      const updated = await incrementGuestUsage(env.DB, profile, ip, totalTokens);
      const remaining = Math.max(0, GUEST_DAILY_LIMIT - updated.tokens_used);

      return jsonResponse({
        ok: true,
        isGuest: true,
        tokens_used: updated.tokens_used,
        limit: GUEST_DAILY_LIMIT,
        remaining,
        exceeded: updated.tokens_used >= GUEST_DAILY_LIMIT,
        last_reset_date: updated.last_reset_date,
      });
    }

    // 2. Logged-in Google user tracking
    const workspace = user.workspace_id
      ? await getWorkspaceById(env.DB, user.workspace_id)
      : user.role === 'super_admin'
      ? await ensureDefaultWorkspace(env.DB, profile)
      : null;

    if (!workspace) {
      return errorResponse('Tài khoản chưa thuộc Workspace nào.', 400);
    }

    const model = String(body.model || 'unknown').trim().slice(0, 120);
    const pluginUsed = body.plugin_used ? String(body.plugin_used).trim().slice(0, 120) : null;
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
      vals.push(model);
    }
    if (profile.usageLogCols.has('prompt_tokens')) {
      cols.push('prompt_tokens');
      vals.push(promptTokens);
    }
    if (profile.usageLogCols.has('completion_tokens')) {
      cols.push('completion_tokens');
      vals.push(completionTokens);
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

    if (totalTokens > 0) {
      const userUpdateSql = profile.userCols.has('updated_at')
        ? "UPDATE users SET tokens_used = COALESCE(tokens_used, 0) + ?, updated_at = datetime('now') WHERE id = ?"
        : 'UPDATE users SET tokens_used = COALESCE(tokens_used, 0) + ? WHERE id = ?';
      statements.push(env.DB.prepare(userUpdateSql).bind(totalTokens, user.id));

      const wsUpdateSql = profile.workspaceCols.has('updated_at')
        ? "UPDATE workspaces SET tokens_used = COALESCE(tokens_used, 0) + ?, updated_at = datetime('now') WHERE id = ?"
        : 'UPDATE workspaces SET tokens_used = COALESCE(tokens_used, 0) + ? WHERE id = ?';
      statements.push(env.DB.prepare(wsUpdateSql).bind(totalTokens, workspace.id));
    }

    if (statements.length > 0) {
      await env.DB.batch(statements);
    }

    const updatedUser = (await getUserByEmail(env.DB, user.email)) || user;
    const updatedWorkspace = (await getWorkspaceById(env.DB, workspace.id)) || workspace;
    const quotaStatus = evaluateQuotaStatus(updatedUser, updatedWorkspace);

    return jsonResponse({
      ok: true,
      isGuest: false,
      log: {
        id: logId,
        model,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
        plugin_used: pluginUsed,
      },
      user: updatedUser,
      workspace: updatedWorkspace,
      quotaStatus,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi lưu thống kê token.';
    return errorResponse(msg, 500);
  }
}
