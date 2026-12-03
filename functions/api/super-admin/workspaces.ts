import { PagesContext } from '../../_shared/types';
import {
  authenticateRequest,
  errorResponse,
  isSuperAdminUser,
  jsonResponse,
} from '../../_shared/auth';
import {
  clearUserWorkspace,
  ensureSchemaAndProfile,
  ensureWorkspaceInviteCode,
  getUserByEmail,
  getWorkspaceById,
  insertUser,
  insertWorkspace,
  normalizeWorkspaceRow,
  SUPER_ADMIN_EMAIL,
  updateWorkspaceStatus,
} from '../../_shared/db';
import {
  sendWorkspaceApprovedEmail,
  sendWorkspaceQuotaUpgradedEmail,
} from '../../_shared/email';

async function loadEnrichedWorkspaces(context: PagesContext) {
  const { env } = context;
  const profile = await ensureSchemaAndProfile(env.DB);
  const wsRes = await env.DB
    .prepare('SELECT * FROM workspaces ORDER BY rowid DESC')
    .all<Record<string, unknown>>();
  const rawWorkspaces = (wsRes.results || []).map(normalizeWorkspaceRow);
  const workspaces = await Promise.all(
    rawWorkspaces.map((ws) => ensureWorkspaceInviteCode(env.DB, profile, ws))
  );

  const usersRes = await env.DB
    .prepare('SELECT id, email, name, role, status, workspace_id, token_limit, tokens_used FROM users')
    .all<Record<string, unknown>>();
  const users = usersRes.results || [];

  const enriched = workspaces.map((ws) => {
    const wsUsers = users.filter((u) => String(u.workspace_id || '') === ws.id);
    const activeUsers = wsUsers.filter(
      (u) => String(u.status || 'active').toLowerCase() !== 'pending'
    );
    const pendingUsers = wsUsers.filter(
      (u) => String(u.status || 'active').toLowerCase() === 'pending'
    );
    const allocatedTokens = activeUsers.reduce((sum, u) => sum + Number(u.token_limit ?? 0), 0);
    const admins = activeUsers
      .filter((u) => u.role === 'workspace_admin' || u.role === 'super_admin')
      .map((u) => String(u.email));

    return {
      ...ws,
      member_count: activeUsers.length,
      pending_member_count: pendingUsers.length,
      allocated_tokens: allocatedTokens,
      admin_emails: admins,
    };
  });

  const summary = {
    total_workspaces: enriched.length,
    active_workspaces: enriched.filter((w) => w.status === 'active').length,
    pending_workspaces: enriched.filter((w) => w.status === 'pending').length,
    locked_workspaces: enriched.filter((w) => w.status === 'locked').length,
    total_members: users.length,
    total_quota: enriched.reduce((sum, w) => sum + w.total_token_quota, 0),
    total_tokens_used: enriched.reduce((sum, w) => sum + w.tokens_used, 0),
  };

  return { workspaces: enriched, summary };
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const actor = await authenticateRequest(request, env);
    if (!actor) return errorResponse('Vui lòng đăng nhập để truy cập.', 401);
    if (!isSuperAdminUser(actor)) {
      return errorResponse(
        `Chỉ Super Admin (${SUPER_ADMIN_EMAIL}) mới có quyền quản trị toàn hệ thống.`,
        403
      );
    }

    const data = await loadEnrichedWorkspaces(context);
    return jsonResponse(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải danh sách Workspaces.';
    return errorResponse(msg, 500);
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const actor = await authenticateRequest(request, env);
    if (!actor) return errorResponse('Vui lòng đăng nhập để thực hiện thao tác.', 401);
    if (!isSuperAdminUser(actor)) {
      return errorResponse(
        `Chỉ Super Admin (${SUPER_ADMIN_EMAIL}) mới có quyền quản trị Workspaces.`,
        403
      );
    }

    const profile = await ensureSchemaAndProfile(env.DB);
    const body = (await request.json().catch(() => null)) as {
      action?:
        | 'create'
        | 'toggle_lock'
        | 'approve_workspace'
        | 'reject_workspace'
        | 'update_quota'
        | 'assign_admin';
      workspace_id?: string;
      name?: string;
      domain?: string;
      total_token_quota?: number;
      is_locked?: boolean;
      admin_email?: string;
      admin_token_limit?: number;
    } | null;

    if (!body) return errorResponse('Dữ liệu gửi lên không hợp lệ.', 400);

    const action = body.action || 'create';

    if (action === 'create') {
      const name = (body.name || '').trim();
      const domain = (body.domain || '').trim();
      const quota = Math.max(0, Math.round(Number(body.total_token_quota ?? 1_000_000)));
      if (!name) return errorResponse('Vui lòng nhập tên Workspace.', 400);

      const created = await insertWorkspace(env.DB, profile, {
        name,
        domain,
        total_token_quota: quota,
        status: 'active',
      });

      const adminEmail = (body.admin_email || '').trim().toLowerCase();
      if (adminEmail && adminEmail.includes('@') && adminEmail !== SUPER_ADMIN_EMAIL) {
        const existingAdmin = await getUserByEmail(env.DB, adminEmail);
        const adminLimit = Math.min(
          quota,
          Math.max(0, Math.round(Number(body.admin_token_limit ?? Math.min(quota, 500_000))))
        );
        if (existingAdmin) {
          const sets = ['workspace_id = ?', 'role = ?', 'token_limit = ?'];
          if (profile.userCols.has('status')) sets.push("status = 'active'");
          await env.DB
            .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
            .bind(created.id, 'workspace_admin', adminLimit, existingAdmin.id)
            .run();
        } else {
          await insertUser(env.DB, profile, {
            email: adminEmail,
            name: adminEmail.split('@')[0],
            role: 'workspace_admin',
            status: 'active',
            workspace_id: created.id,
            token_limit: adminLimit,
          });
        }
      }

      const data = await loadEnrichedWorkspaces(context);
      return jsonResponse({ ok: true, workspace: created, ...data }, 201);
    }

    if (action === 'approve_workspace') {
      const workspaceId = (body.workspace_id || '').trim();
      if (!workspaceId) return errorResponse('Thiếu workspace_id.', 400);

      const target = await getWorkspaceById(env.DB, workspaceId);
      if (!target) return errorResponse('Không tìm thấy Workspace.', 404);

      await updateWorkspaceStatus(env.DB, profile, workspaceId, 'active');
      const activated = await ensureWorkspaceInviteCode(env.DB, profile, {
        ...target,
        status: 'active',
        is_locked: false,
      });

      // Notify workspace creator / workspace_admin(s) via Google Apps Script Webhook
      const adminsRes = await env.DB
        .prepare("SELECT email FROM users WHERE workspace_id = ? AND role = 'workspace_admin'")
        .bind(workspaceId)
        .all<{ email: string }>();
      let recipientEmails = (adminsRes.results || [])
        .map((r) => String(r.email || '').trim().toLowerCase())
        .filter((e) => e.includes('@'));

      if (recipientEmails.length === 0) {
        const anyUsersRes = await env.DB
          .prepare('SELECT email FROM users WHERE workspace_id = ? LIMIT 5')
          .bind(workspaceId)
          .all<{ email: string }>();
        recipientEmails = (anyUsersRes.results || [])
          .map((r) => String(r.email || '').trim().toLowerCase())
          .filter((e) => e.includes('@'));
      }

      const origin = (env.APP_URL || '').trim() || new URL(request.url).origin;
      const baseOrigin = origin.replace(/\/+$/, '');
      const emailNotification = await sendWorkspaceApprovedEmail(env, {
        recipientEmails,
        workspaceName: activated.name,
        inviteCode: activated.invite_code,
        totalTokenQuota: activated.total_token_quota,
        workspaceUrl: `${baseOrigin}/workspace`,
        adminPortalUrl: `${baseOrigin}/workspace-admin`,
      });

      const data = await loadEnrichedWorkspaces(context);
      return jsonResponse({ ok: true, emailNotification, ...data });
    }

    if (action === 'reject_workspace') {
      const workspaceId = (body.workspace_id || '').trim();
      if (!workspaceId) return errorResponse('Thiếu workspace_id.', 400);

      const target = await getWorkspaceById(env.DB, workspaceId);
      if (!target) return errorResponse('Không tìm thấy Workspace.', 404);
      if (target.status !== 'pending') {
        return errorResponse('Chỉ có thể từ chối các Workspace đang ở trạng thái chờ duyệt (Pending).', 400);
      }

      const attachedUsers = await env.DB
        .prepare('SELECT id, role FROM users WHERE workspace_id = ?')
        .bind(workspaceId)
        .all<{ id: string; role: string }>();

      for (const u of attachedUsers.results || []) {
        if (u.role !== 'super_admin') {
          await clearUserWorkspace(env.DB, profile, u.id);
        }
      }

      await env.DB.prepare('DELETE FROM workspaces WHERE id = ?').bind(workspaceId).run();
      const data = await loadEnrichedWorkspaces(context);
      return jsonResponse({ ok: true, ...data });
    }

    if (action === 'toggle_lock') {
      const workspaceId = (body.workspace_id || '').trim();
      if (!workspaceId) return errorResponse('Thiếu workspace_id.', 400);

      const target = await getWorkspaceById(env.DB, workspaceId);
      if (!target) return errorResponse('Không tìm thấy Workspace.', 404);

      const nextLocked =
        typeof body.is_locked === 'boolean' ? body.is_locked : !target.is_locked;
      await updateWorkspaceStatus(
        env.DB,
        profile,
        workspaceId,
        nextLocked ? 'locked' : 'active'
      );

      const data = await loadEnrichedWorkspaces(context);
      return jsonResponse({ ok: true, is_locked: nextLocked, ...data });
    }

    if (action === 'update_quota') {
      const workspaceId = (body.workspace_id || '').trim();
      if (!workspaceId) return errorResponse('Thiếu workspace_id.', 400);

      const target = await getWorkspaceById(env.DB, workspaceId);
      if (!target) return errorResponse('Không tìm thấy Workspace.', 404);

      const quota = Math.max(0, Math.round(Number(body.total_token_quota)));
      if (Number.isNaN(quota)) {
        return errorResponse('Giá trị total_token_quota không hợp lệ.', 400);
      }

      const sets: string[] = ['total_token_quota = ?'];
      const vals: unknown[] = [quota];

      if (body.name && body.name.trim() && profile.workspaceCols.has('name')) {
        sets.push('name = ?');
        vals.push(body.name.trim());
      }
      if (body.domain !== undefined && profile.workspaceCols.has('domain')) {
        sets.push('domain = ?');
        vals.push(body.domain.trim());
      }
      if (profile.workspaceCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }

      vals.push(workspaceId);
      await env.DB
        .prepare(`UPDATE workspaces SET ${sets.join(', ')} WHERE id = ?`)
        .bind(...vals)
        .run();

      // If Super Admin increased token quota, send congratulatory email to workspace_admin(s)
      let emailNotification = null;
      if (quota > target.total_token_quota) {
        const adminsRes = await env.DB
          .prepare("SELECT email FROM users WHERE workspace_id = ? AND role = 'workspace_admin'")
          .bind(workspaceId)
          .all<{ email: string }>();
        const recipientEmails = (adminsRes.results || [])
          .map((r) => String(r.email || '').trim().toLowerCase())
          .filter((e) => e.includes('@'));

        if (recipientEmails.length > 0) {
          const origin = (env.APP_URL || '').trim() || new URL(request.url).origin;
          const baseOrigin = origin.replace(/\/+$/, '');
          emailNotification = await sendWorkspaceQuotaUpgradedEmail(env, {
            recipientEmails,
            workspaceName: body.name?.trim() || target.name,
            previousQuota: target.total_token_quota,
            newQuota: quota,
            workspaceUrl: `${baseOrigin}/workspace`,
          });
        }
      }

      const data = await loadEnrichedWorkspaces(context);
      return jsonResponse({ ok: true, emailNotification, ...data });
    }

    if (action === 'assign_admin') {
      const workspaceId = (body.workspace_id || '').trim();
      const adminEmail = (body.admin_email || '').trim().toLowerCase();
      if (!workspaceId || !adminEmail || !adminEmail.includes('@')) {
        return errorResponse('Vui lòng cung cấp workspace_id và email quản trị viên hợp lệ.', 400);
      }
      if (adminEmail === SUPER_ADMIN_EMAIL) {
        return errorResponse('Tài khoản này đã là Super Admin toàn hệ thống.', 400);
      }

      const target = await getWorkspaceById(env.DB, workspaceId);
      if (!target) return errorResponse('Không tìm thấy Workspace.', 404);

      const existing = await getUserByEmail(env.DB, adminEmail);
      const defaultLimit = Math.min(target.total_token_quota, 250_000);
      if (existing) {
        const sets = ['workspace_id = ?', 'role = ?'];
        if (profile.userCols.has('status')) sets.push("status = 'active'");
        await env.DB
          .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
          .bind(workspaceId, 'workspace_admin', existing.id)
          .run();
      } else {
        await insertUser(env.DB, profile, {
          email: adminEmail,
          name: adminEmail.split('@')[0],
          role: 'workspace_admin',
          status: 'active',
          workspace_id: workspaceId,
          token_limit: defaultLimit,
        });
      }

      const data = await loadEnrichedWorkspaces(context);
      return jsonResponse({ ok: true, ...data });
    }

    return errorResponse('Hành động không được hỗ trợ.', 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi cập nhật Workspace.';
    return errorResponse(msg, 500);
  }
}
