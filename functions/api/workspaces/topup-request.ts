import { PagesContext, TokenPackageId } from '../../_shared/types';
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
} from '../../_shared/auth';
import {
  ensureDefaultWorkspace,
  ensureSchemaAndProfile,
  getWorkspaceById,
  SUPER_ADMIN_EMAIL,
  TOKEN_PACKAGES,
} from '../../_shared/db';
import { sendTokenTopupRequestEmailToSuperAdmin } from '../../_shared/email';

/** POST /api/workspaces/topup-request — Request additional trial token quota from GOAI WORKER Super Admin via GAS Webhook */
export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const user = await authenticateRequest(request, env);
    if (!user) {
      return errorResponse('Vui lòng đăng nhập Google để gửi yêu cầu cấp thêm hạn mức dùng thử.', 401);
    }

    const body = (await request.json().catch(() => ({}))) as {
      package_id?: TokenPackageId;
      contact_phone?: string;
      note?: string;
    };

    const pkg =
      body?.package_id && body.package_id in TOKEN_PACKAGES
        ? TOKEN_PACKAGES[body.package_id]
        : {
            id: 'starter' as TokenPackageId,
            name: 'Cấp thêm hạn mức dùng thử',
            label: 'Cấp thêm hạn mức dùng thử GOAI WORKER',
            tokens: 500_000,
          };

    const profile = await ensureSchemaAndProfile(env.DB);
    const workspace = user.workspace_id
      ? await getWorkspaceById(env.DB, user.workspace_id)
      : user.role === 'super_admin'
      ? await ensureDefaultWorkspace(env.DB, profile)
      : null;

    const origin = (env.APP_URL || '').trim() || new URL(request.url).origin;
    const superAdminUrl = `${origin.replace(/\/+$/, '')}/super-admin`;

    const emailNotification = await sendTokenTopupRequestEmailToSuperAdmin(env, {
      superAdminEmail: SUPER_ADMIN_EMAIL,
      requesterName: user.name,
      requesterEmail: user.email,
      workspaceName: workspace?.name || 'GOAI WORKER',
      workspaceId: workspace?.id || 'N/A',
      currentUsed: workspace?.tokens_used ?? user.tokens_used,
      currentQuota: workspace?.total_token_quota ?? user.token_limit,
      packageLabel: pkg.label,
      packageTokens: pkg.tokens,
      contactPhone: body?.contact_phone?.trim(),
      note:
        body?.note?.trim() ||
        'Khách hàng chưa có tài khoản OpenRouter và muốn Admin GOAI WORKER cấp thêm hạn mức dùng thử.',
      superAdminUrl,
    });

    return jsonResponse({
      ok: true,
      emailNotification,
      message: emailNotification.sent
        ? `Đã gửi yêu cầu cấp thêm hạn mức dùng thử tới Admin GOAI WORKER (${SUPER_ADMIN_EMAIL}).`
        : `Đã ghi nhận yêu cầu cấp thêm hạn mức dùng thử. (${emailNotification.reason || 'Vui lòng chờ Admin phản hồi'})`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi gửi yêu cầu cấp thêm hạn mức.';
    return errorResponse(msg, 500);
  }
}
