import { PagesContext, TokenPackageId } from '../../_shared/types';
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
  signSessionToken,
} from '../../_shared/auth';
import {
  clearUserWorkspace,
  DEFAULT_MEMBER_TOKEN_LIMIT,
  ensureSchemaAndProfile,
  evaluateQuotaStatus,
  generateInviteCode,
  generateWorkspaceSlug,
  getUserByEmail,
  getWorkspaceActiveAllocatedTokens,
  getWorkspaceById,
  getWorkspaceByInviteCode,
  insertWorkspace,
  normalizeWorkspaceRow,
  SUPER_ADMIN_EMAIL,
  TOKEN_PACKAGES,
} from '../../_shared/db';
import {
  sendJoinRequestEmailToAdmins,
  sendNewWorkspacePendingEmailToSuperAdmin,
} from '../../_shared/email';

/** GET /api/workspace/onboarding?q=... — Search active workspaces by name or domain (never returns invite_code) */
export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const user = await authenticateRequest(request, env);
    if (!user) return errorResponse('Vui lòng đăng nhập để tìm Workspace.', 401);

    await ensureSchemaAndProfile(env.DB);
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();

    const wsRes = q
      ? await env.DB
          .prepare(
            "SELECT * FROM workspaces WHERE status = 'active' AND (lower(name) LIKE ? OR lower(domain) LIKE ? OR lower(slug) LIKE ?) ORDER BY rowid DESC LIMIT 15"
          )
          .bind(`%${q}%`, `%${q}%`, `%${q}%`)
          .all<Record<string, unknown>>()
      : await env.DB
          .prepare("SELECT * FROM workspaces WHERE status = 'active' ORDER BY rowid DESC LIMIT 12")
          .all<Record<string, unknown>>();

    const usersRes = await env.DB
      .prepare('SELECT workspace_id, status FROM users WHERE workspace_id IS NOT NULL')
      .all<Record<string, unknown>>();
    const allUsers = usersRes.results || [];

    const workspaces = (wsRes.results || []).map((row) => {
      const ws = normalizeWorkspaceRow(row);
      const memberCount = allUsers.filter(
        (u) =>
          String(u.workspace_id) === ws.id &&
          String(u.status || 'active').toLowerCase() !== 'pending'
      ).length;
      return {
        id: ws.id,
        name: ws.name,
        domain: ws.domain,
        member_count: memberCount,
      };
    });

    return jsonResponse({ workspaces });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi tìm kiếm Workspace.';
    return errorResponse(msg, 500);
  }
}

/** POST /api/workspace/onboarding — Create pending workspace (with Token Package + GAS email to Super Admin), join by invite_code, request join, or cancel pending request */
export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const actor = await authenticateRequest(request, env);
    if (!actor) return errorResponse('Vui lòng đăng nhập để tiếp tục.', 401);

    const profile = await ensureSchemaAndProfile(env.DB);
    const body = (await request.json().catch(() => null)) as {
      action?: 'create_workspace' | 'join_by_code' | 'request_join' | 'cancel_request';
      name?: string;
      domain?: string;
      package_id?: TokenPackageId;
      invite_code?: string;
      workspace_id?: string;
    } | null;

    if (!body || !body.action) {
      return errorResponse('Thiếu hành động onboarding hợp lệ.', 400);
    }

    // 1. Choice A: Create a brand-new workspace with selected Token Package (status = 'pending' + GAS Webhook email to Super Admin)
    if (body.action === 'create_workspace') {
      const name = (body.name || '').trim();
      const domain = (body.domain || '').trim();
      if (name.length < 2) {
        return errorResponse('Vui lòng nhập tên công ty / nhóm tối thiểu 2 ký tự.', 400);
      }

      const pkgId: TokenPackageId =
        body.package_id && body.package_id in TOKEN_PACKAGES ? body.package_id : 'starter';
      const selectedPkg = TOKEN_PACKAGES[pkgId];

      const slug = generateWorkspaceSlug(name);
      const inviteCode = generateInviteCode(8);

      const created = await insertWorkspace(env.DB, profile, {
        name,
        slug,
        domain: domain || '',
        invite_code: inviteCode,
        total_token_quota: selectedPkg.tokens,
        status: 'pending',
      });

      const initialAdminLimit = Math.min(selectedPkg.tokens, 500_000);
      const sets = ['workspace_id = ?', 'role = ?', 'token_limit = ?'];
      const vals: unknown[] = [created.id, 'workspace_admin', initialAdminLimit];
      if (profile.userCols.has('status')) {
        sets.push('status = ?');
        vals.push('active');
      }
      if (profile.userCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }
      vals.push(actor.id);

      await env.DB
        .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
        .bind(...vals)
        .run();

      const origin = (env.APP_URL || '').trim() || new URL(request.url).origin;
      const superAdminUrl = `${origin.replace(/\/+$/, '')}/super-admin`;

      const emailNotification = await sendNewWorkspacePendingEmailToSuperAdmin(env, {
        superAdminEmail: SUPER_ADMIN_EMAIL,
        creatorName: actor.name,
        creatorEmail: actor.email,
        workspaceName: created.name,
        slug: created.slug || slug,
        inviteCode: created.invite_code || inviteCode,
        packageLabel: selectedPkg.label,
        requestedQuota: selectedPkg.tokens,
        superAdminUrl,
      });

      const updatedUser = (await getUserByEmail(env.DB, actor.email)) || actor;
      const quotaStatus = evaluateQuotaStatus(updatedUser, created);
      const sessionToken = await signSessionToken(updatedUser, env.AUTH_SECRET);

      return jsonResponse(
        {
          ok: true,
          user: updatedUser,
          workspace: created,
          quotaStatus,
          sessionToken,
          emailNotification,
          message: emailNotification.sent
            ? `Đã đăng ký Workspace "${created.name}" (${selectedPkg.label}) và gửi email báo Super Admin duyệt.`
            : `Đã đăng ký Workspace "${created.name}" (${selectedPkg.label}). Yêu cầu đang chờ Super Admin duyệt kích hoạt.`,
        },
        201
      );
    }

    // 2. Choice B1: Auto-join existing Workspace via Invite Code
    if (body.action === 'join_by_code') {
      const code = (body.invite_code || '').trim().toUpperCase();
      if (!code) {
        return errorResponse('Vui lòng nhập Mã mời (Invite Code).', 400);
      }

      const workspace = await getWorkspaceByInviteCode(env.DB, code);
      if (!workspace) {
        return errorResponse('Mã mời không tồn tại hoặc đã bị thay đổi. Vui lòng kiểm tra lại.', 404);
      }
      if (workspace.status === 'pending') {
        return errorResponse('Workspace này đang chờ Super Admin duyệt, chưa thể tham gia.', 400);
      }
      if (workspace.is_locked) {
        return errorResponse('Workspace này hiện đang bị khóa.', 403);
      }

      const allocated = await getWorkspaceActiveAllocatedTokens(env.DB, workspace.id, actor.id);
      const remaining = Math.max(0, workspace.total_token_quota - allocated);
      const safeLimit = Math.min(DEFAULT_MEMBER_TOKEN_LIMIT, remaining);

      const sets = ['workspace_id = ?', 'role = ?', 'token_limit = ?'];
      const vals: unknown[] = [workspace.id, 'member', safeLimit];
      if (profile.userCols.has('status')) {
        sets.push('status = ?');
        vals.push('active');
      }
      if (profile.userCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }
      vals.push(actor.id);

      await env.DB
        .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
        .bind(...vals)
        .run();

      const updatedUser = (await getUserByEmail(env.DB, actor.email)) || actor;
      const quotaStatus = evaluateQuotaStatus(updatedUser, workspace);
      const sessionToken = await signSessionToken(updatedUser, env.AUTH_SECRET);

      return jsonResponse({
        ok: true,
        user: updatedUser,
        workspace,
        quotaStatus,
        sessionToken,
        message: `Chào mừng bạn gia nhập Workspace "${workspace.name}"!`,
      });
    }

    // 3. Choice B2: Request to join existing Workspace by searching name (status = 'pending' + GAS Webhook email to Workspace Admin)
    if (body.action === 'request_join') {
      const workspaceId = (body.workspace_id || '').trim();
      if (!workspaceId) {
        return errorResponse('Vui lòng chọn Workspace bạn muốn xin gia nhập.', 400);
      }

      const workspace = await getWorkspaceById(env.DB, workspaceId);
      if (!workspace) {
        return errorResponse('Không tìm thấy Workspace đã chọn.', 404);
      }
      if (workspace.status !== 'active') {
        return errorResponse('Workspace này hiện không nhận yêu cầu gia nhập.', 400);
      }

      const sets = ['workspace_id = ?', 'role = ?', 'token_limit = ?'];
      const vals: unknown[] = [workspace.id, 'member', 0];
      if (profile.userCols.has('status')) {
        sets.push('status = ?');
        vals.push('pending');
      }
      if (profile.userCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }
      vals.push(actor.id);

      await env.DB
        .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
        .bind(...vals)
        .run();

      const adminRes = await env.DB
        .prepare(
          "SELECT email FROM users WHERE workspace_id = ? AND role IN ('workspace_admin', 'super_admin') AND COALESCE(status, 'active') = 'active'"
        )
        .bind(workspace.id)
        .all<{ email: string }>();

      const adminEmails = (adminRes.results || [])
        .map((r) => String(r.email || '').trim().toLowerCase())
        .filter((e) => e.includes('@') && e !== actor.email);

      if (adminEmails.length === 0) {
        adminEmails.push(SUPER_ADMIN_EMAIL);
      }

      const origin = (env.APP_URL || '').trim() || new URL(request.url).origin;
      const adminPortalUrl = `${origin.replace(/\/+$/, '')}/workspace-admin`;

      const emailNotification = await sendJoinRequestEmailToAdmins(env, {
        adminEmails,
        requesterName: actor.name,
        requesterEmail: actor.email,
        workspaceName: workspace.name,
        adminPortalUrl,
      });

      const updatedUser = (await getUserByEmail(env.DB, actor.email)) || actor;
      const quotaStatus = evaluateQuotaStatus(updatedUser, workspace);
      const sessionToken = await signSessionToken(updatedUser, env.AUTH_SECRET);

      return jsonResponse({
        ok: true,
        user: updatedUser,
        workspace,
        quotaStatus,
        sessionToken,
        emailNotification,
        message: emailNotification.sent
          ? `Đã gửi yêu cầu gia nhập "${workspace.name}" và gửi email thông báo tới Workspace Admin.`
          : `Đã gửi yêu cầu gia nhập "${workspace.name}". Vui lòng chờ Workspace Admin phê duyệt.`,
      });
    }

    // 4. Cancel pending join request
    if (body.action === 'cancel_request') {
      if (actor.role === 'super_admin') {
        return errorResponse('Super Admin không thể hủy Workspace mặc định.', 400);
      }

      await clearUserWorkspace(env.DB, profile, actor.id);
      const updatedUser = (await getUserByEmail(env.DB, actor.email)) || actor;
      const quotaStatus = evaluateQuotaStatus(updatedUser, null);
      const sessionToken = await signSessionToken(updatedUser, env.AUTH_SECRET);

      return jsonResponse({
        ok: true,
        user: updatedUser,
        workspace: null,
        quotaStatus,
        sessionToken,
        message: 'Đã hủy yêu cầu. Bạn có thể chọn Workspace khác hoặc nhập Mã mời.',
      });
    }

    return errorResponse('Hành động không được hỗ trợ.', 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi xử lý gia nhập Workspace.';
    return errorResponse(msg, 500);
  }
}
