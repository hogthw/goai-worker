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
  getWorkspaceById,
} from '../../_shared/db';

/**
 * POST /api/workspaces/openrouter-key
 * Save or remove a Workspace's shared custom_openrouter_key in Cloudflare D1.
 */
export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const user = await authenticateRequest(request, env);
    if (!user) {
      return errorResponse('Vui lòng đăng nhập Google để cấu hình OpenRouter API Key.', 401);
    }

    const profile = await ensureSchemaAndProfile(env.DB);
    const workspace = user.workspace_id
      ? await getWorkspaceById(env.DB, user.workspace_id)
      : user.role === 'super_admin'
      ? await ensureDefaultWorkspace(env.DB, profile)
      : null;

    if (!workspace) {
      return errorResponse('Tài khoản chưa thuộc Workspace nào.', 400);
    }

    const body = (await request.json().catch(() => null)) as {
      action?: 'save' | 'remove';
      api_key?: string;
    } | null;

    if (!body) return errorResponse('Payload không hợp lệ.', 400);

    if (body.action === 'remove') {
      const sql = profile.workspaceCols.has('updated_at')
        ? "UPDATE workspaces SET custom_openrouter_key = '', updated_at = datetime('now') WHERE id = ?"
        : "UPDATE workspaces SET custom_openrouter_key = '' WHERE id = ?";
      await env.DB.prepare(sql).bind(workspace.id).run();

      const updatedWs = (await getWorkspaceById(env.DB, workspace.id)) || workspace;
      const quotaStatus = evaluateQuotaStatus(user, updatedWs);
      return jsonResponse({
        ok: true,
        user,
        workspace: updatedWs,
        quotaStatus,
        message: 'Đã gỡ OpenRouter API Key riêng của Workspace.',
      });
    }

    const apiKey = (body.api_key || '').trim();
    if (!apiKey || !apiKey.startsWith('sk-or-')) {
      return errorResponse(
        'OpenRouter API Key không đúng định dạng (phải bắt đầu bằng sk-or-v1-...).',
        400
      );
    }

    // Verify the key directly with OpenRouter before saving
    try {
      const checkRes = await fetch('https://openrouter.ai/api/v1/auth/key', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!checkRes.ok) {
        const errJson = (await checkRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        return errorResponse(
          errJson?.error?.message ||
            `OpenRouter API Key không hợp lệ (HTTP ${checkRes.status}). Vui lòng kiểm tra lại.`,
          400
        );
      }
    } catch {
      return errorResponse(
        'Không thể xác thực Key tới OpenRouter lúc này. Vui lòng kiểm tra mạng và thử lại.',
        502
      );
    }

    const sql = profile.workspaceCols.has('updated_at')
      ? "UPDATE workspaces SET custom_openrouter_key = ?, updated_at = datetime('now') WHERE id = ?"
      : 'UPDATE workspaces SET custom_openrouter_key = ? WHERE id = ?';
    await env.DB.prepare(sql).bind(apiKey, workspace.id).run();

    const updatedWs = (await getWorkspaceById(env.DB, workspace.id)) || workspace;
    const quotaStatus = evaluateQuotaStatus(user, updatedWs);

    return jsonResponse({
      ok: true,
      user,
      workspace: updatedWs,
      quotaStatus,
      message: `Đã lưu & kích hoạt OpenRouter API Key riêng cho Workspace "${updatedWs.name}". Toàn bộ thành viên hiện có thể dùng không giới hạn!`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi lưu OpenRouter API Key.';
    return errorResponse(msg, 500);
  }
}
