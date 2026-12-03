import { PagesContext, UserRole } from '../../_shared/types';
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
  generateInviteCode,
  getUserByEmail,
  getWorkspaceById,
  insertUser,
  normalizeUserRow,
  SUPER_ADMIN_EMAIL,
} from '../../_shared/db';

async function loadWorkspaceMembersPayload(context: PagesContext, workspaceId: string) {
  const { env } = context;
  const profile = await ensureSchemaAndProfile(env.DB);
  const foundWorkspace = await getWorkspaceById(env.DB, workspaceId);
  if (!foundWorkspace) return null;

  const workspace = await ensureWorkspaceInviteCode(env.DB, profile, foundWorkspace);

  const membersRes = await env.DB
    .prepare('SELECT * FROM users WHERE workspace_id = ? ORDER BY rowid DESC')
    .bind(workspaceId)
    .all<Record<string, unknown>>();
  const allMembers = (membersRes.results || []).map(normalizeUserRow);

  const activeMembers = allMembers.filter((m) => m.status !== 'pending');
  const pendingMembers = allMembers.filter((m) => m.status === 'pending');

  const allocatedTokens = activeMembers.reduce((sum, m) => sum + m.token_limit, 0);
  const remainingAllocatableTokens = Math.max(
    0,
    workspace.total_token_quota - allocatedTokens
  );

  return {
    workspace,
    members: activeMembers,
    pending_members: pendingMembers,
    allocated_tokens: allocatedTokens,
    remaining_allocatable_tokens: remainingAllocatableTokens,
  };
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const actor = await authenticateRequest(request, env);
    if (!actor) return errorResponse('Vui lòng đăng nhập để truy cập.', 401);

    const isSuper = isSuperAdminUser(actor);
    if (actor.role !== 'workspace_admin' && !isSuper) {
      return errorResponse(
        'Bạn cần quyền Workspace Admin để quản lý nhân sự và phân bổ hạn mức.',
        403
      );
    }

    const url = new URL(request.url);
    const requestedWsId = url.searchParams.get('workspace_id')?.trim();
    const targetWorkspaceId =
      isSuper && requestedWsId ? requestedWsId : actor.workspace_id || '';

    if (!targetWorkspaceId) {
      return errorResponse('Tài khoản chưa được gắn với Workspace nào.', 400);
    }

    const payload = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
    if (!payload) return errorResponse('Không tìm thấy Workspace tương ứng.', 404);

    return jsonResponse(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải danh sách thành viên.';
    return errorResponse(msg, 500);
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);

    const actor = await authenticateRequest(request, env);
    if (!actor) return errorResponse('Vui lòng đăng nhập để thực hiện thao tác.', 401);

    const isSuper = isSuperAdminUser(actor);
    if (actor.role !== 'workspace_admin' && !isSuper) {
      return errorResponse(
        'Chỉ Workspace Admin mới có quyền quản lý nhân sự, mã mời và phê duyệt thành viên.',
        403
      );
    }

    const profile = await ensureSchemaAndProfile(env.DB);
    const body = (await request.json().catch(() => null)) as {
      action?:
        | 'invite'
        | 'update_member'
        | 'remove_member'
        | 'regenerate_invite_code'
        | 'approve_member'
        | 'reject_member';
      workspace_id?: string;
      member_id?: string;
      email?: string;
      name?: string;
      role?: 'workspace_admin' | 'member';
      token_limit?: number;
    } | null;

    if (!body) return errorResponse('Payload không hợp lệ.', 400);

    const targetWorkspaceId =
      isSuper && body.workspace_id?.trim()
        ? body.workspace_id.trim()
        : actor.workspace_id || '';

    if (!targetWorkspaceId) {
      return errorResponse('Thiếu workspace_id.', 400);
    }

    const current = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
    if (!current) return errorResponse('Không tìm thấy Workspace.', 404);

    if (current.workspace.is_locked && !isSuper) {
      return errorResponse('Workspace đang bị khóa, không thể thay đổi nhân sự.', 403);
    }

    const action = body.action || 'invite';

    // 1. Regenerate Workspace Invite Code
    if (action === 'regenerate_invite_code') {
      const nextCode = generateInviteCode();
      const sets = ['invite_code = ?'];
      if (profile.workspaceCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }
      await env.DB
        .prepare(`UPDATE workspaces SET ${sets.join(', ')} WHERE id = ?`)
        .bind(nextCode, targetWorkspaceId)
        .run();

      const updated = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
      return jsonResponse({ ok: true, invite_code: nextCode, ...updated });
    }

    // 2. Approve Pending Member + Allocate token_limit
    if (action === 'approve_member') {
      const memberId = (body.member_id || '').trim();
      if (!memberId) return errorResponse('Thiếu member_id.', 400);

      const pendingUser = current.pending_members.find((m) => m.id === memberId);
      if (!pendingUser) {
        return errorResponse('Không tìm thấy yêu cầu gia nhập đang chờ duyệt.', 404);
      }

      const tokenLimit = Math.max(0, Math.round(Number(body.token_limit ?? 0)));
      if (Number.isNaN(tokenLimit)) {
        return errorResponse('Giá trị token_limit không hợp lệ.', 400);
      }

      const projectedAllocated = current.allocated_tokens + tokenLimit;
      if (
        !current.workspace.has_custom_openrouter_key &&
        projectedAllocated > current.workspace.total_token_quota
      ) {
        return errorResponse(
          `Tổng hạn mức phân bổ (${projectedAllocated.toLocaleString()}) vượt quá quota Workspace (${current.workspace.total_token_quota.toLocaleString()}). Hạn mức tối đa có thể cấp: ${current.remaining_allocatable_tokens.toLocaleString()} tokens.`,
          400
        );
      }

      const role: UserRole =
        body.role === 'workspace_admin' ? 'workspace_admin' : 'member';

      const sets = ['role = ?', 'token_limit = ?'];
      const vals: unknown[] = [role, tokenLimit];
      if (profile.userCols.has('status')) {
        sets.push("status = 'active'");
      }
      if (profile.userCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }
      vals.push(pendingUser.id, targetWorkspaceId);

      await env.DB
        .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ? AND workspace_id = ?`)
        .bind(...vals)
        .run();

      const updated = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
      return jsonResponse({ ok: true, ...updated });
    }

    // 3. Reject Pending Member (detach from workspace so they can pick another)
    if (action === 'reject_member') {
      const memberId = (body.member_id || '').trim();
      if (!memberId) return errorResponse('Thiếu member_id.', 400);

      const pendingUser = current.pending_members.find((m) => m.id === memberId);
      if (!pendingUser) {
        return errorResponse('Không tìm thấy yêu cầu gia nhập đang chờ duyệt.', 404);
      }

      await clearUserWorkspace(env.DB, profile, pendingUser.id);
      const updated = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
      return jsonResponse({ ok: true, ...updated });
    }

    // 4. Invite Member by Email
    if (action === 'invite') {
      const email = (body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return errorResponse('Vui lòng nhập địa chỉ email thành viên hợp lệ.', 400);
      }

      const role: UserRole =
        body.role === 'workspace_admin' ? 'workspace_admin' : 'member';
      const tokenLimit = Math.max(0, Math.round(Number(body.token_limit ?? 0)));
      if (Number.isNaN(tokenLimit)) {
        return errorResponse('Hạn mức token_limit không hợp lệ.', 400);
      }

      const existing = await getUserByEmail(env.DB, email);
      if (existing && existing.workspace_id === targetWorkspaceId && existing.status !== 'pending') {
        return errorResponse(`Thành viên ${email} đã có trong Workspace này.`, 400);
      }
      if (existing && existing.email === SUPER_ADMIN_EMAIL) {
        return errorResponse('Không thể thay đổi tài khoản Super Admin.', 403);
      }

      const projectedAllocated = current.allocated_tokens + tokenLimit;
      if (
        !current.workspace.has_custom_openrouter_key &&
        projectedAllocated > current.workspace.total_token_quota
      ) {
        return errorResponse(
          `Tổng hạn mức phân bổ (${projectedAllocated.toLocaleString()}) vượt quá hạn mức Workspace (${current.workspace.total_token_quota.toLocaleString()}). Hạn mức còn lại có thể chia: ${current.remaining_allocatable_tokens.toLocaleString()} tokens.`,
          400
        );
      }

      if (existing) {
        const sets = [
          'workspace_id = ?',
          'role = ?',
          'token_limit = ?',
          'name = COALESCE(NULLIF(?, ""), name)',
        ];
        if (profile.userCols.has('status')) sets.push("status = 'active'");
        if (profile.userCols.has('updated_at')) sets.push("updated_at = datetime('now')");
        await env.DB
          .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
          .bind(targetWorkspaceId, role, tokenLimit, (body.name || '').trim(), existing.id)
          .run();
      } else {
        await insertUser(env.DB, profile, {
          email,
          name: (body.name || '').trim() || email.split('@')[0],
          role,
          status: 'active',
          workspace_id: targetWorkspaceId,
          token_limit: tokenLimit,
        });
      }

      const updated = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
      return jsonResponse({ ok: true, ...updated }, 201);
    }

    // 5. Update Active Member Role / token_limit
    if (action === 'update_member') {
      const memberId = (body.member_id || '').trim();
      if (!memberId) return errorResponse('Thiếu member_id.', 400);

      const targetMember = current.members.find((m) => m.id === memberId);
      if (!targetMember) {
        return errorResponse('Không tìm thấy nhân sự trong Workspace này.', 404);
      }
      if (targetMember.email === SUPER_ADMIN_EMAIL && !isSuper) {
        return errorResponse('Không thể chỉnh sửa tài khoản Super Admin.', 403);
      }

      const nextRole: UserRole =
        targetMember.email === SUPER_ADMIN_EMAIL
          ? 'super_admin'
          : body.role === 'workspace_admin' || body.role === 'member'
          ? body.role
          : targetMember.role;

      if (targetMember.id === actor.id && !isSuper && nextRole !== 'workspace_admin') {
        return errorResponse('Bạn không thể tự hạ quyền Workspace Admin của chính mình.', 400);
      }

      const nextLimit =
        body.token_limit !== undefined
          ? Math.max(0, Math.round(Number(body.token_limit)))
          : targetMember.token_limit;

      if (Number.isNaN(nextLimit)) {
        return errorResponse('Giá trị token_limit không hợp lệ.', 400);
      }

      const otherMembersAllocated = current.allocated_tokens - targetMember.token_limit;
      const projectedAllocated = otherMembersAllocated + nextLimit;
      if (
        !current.workspace.has_custom_openrouter_key &&
        projectedAllocated > current.workspace.total_token_quota
      ) {
        const maxForThisMember = Math.max(
          0,
          current.workspace.total_token_quota - otherMembersAllocated
        );
        return errorResponse(
          `Tổng hạn mức chia (${projectedAllocated.toLocaleString()}) vượt quá quota Workspace (${current.workspace.total_token_quota.toLocaleString()}). Hạn mức tối đa có thể gán cho nhân sự này là ${maxForThisMember.toLocaleString()} tokens.`,
          400
        );
      }

      const sets: string[] = ['role = ?', 'token_limit = ?'];
      const vals: unknown[] = [nextRole, nextLimit];
      if (profile.userCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }
      vals.push(targetMember.id, targetWorkspaceId);

      await env.DB
        .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ? AND workspace_id = ?`)
        .bind(...vals)
        .run();

      const updated = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
      return jsonResponse({ ok: true, ...updated });
    }

    // 6. Remove Active Member
    if (action === 'remove_member') {
      const memberId = (body.member_id || '').trim();
      if (!memberId) return errorResponse('Thiếu member_id.', 400);

      const targetMember = current.members.find((m) => m.id === memberId);
      if (!targetMember) {
        return errorResponse('Không tìm thấy nhân sự trong Workspace này.', 404);
      }
      if (targetMember.id === actor.id) {
        return errorResponse('Bạn không thể tự xóa chính mình khỏi Workspace.', 400);
      }
      if (targetMember.email === SUPER_ADMIN_EMAIL) {
        return errorResponse('Không thể xóa tài khoản Super Admin.', 403);
      }

      await clearUserWorkspace(env.DB, profile, targetMember.id);
      const updated = await loadWorkspaceMembersPayload(context, targetWorkspaceId);
      return jsonResponse({ ok: true, ...updated });
    }

    return errorResponse('Hành động không được hỗ trợ.', 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi cập nhật nhân sự Workspace.';
    return errorResponse(msg, 500);
  }
}
