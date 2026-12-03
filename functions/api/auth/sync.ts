import { PagesContext, UserRole, WorkspaceRecord } from '../../_shared/types';
import {
  authenticateRequest,
  errorResponse,
  jsonResponse,
  signSessionToken,
  verifyGoogleAccessToken,
} from '../../_shared/auth';
import {
  DEFAULT_MEMBER_TOKEN_LIMIT,
  DEFAULT_WORKSPACE_TOKEN_QUOTA,
  ensureDefaultWorkspace,
  ensureSchemaAndProfile,
  ensureWorkspaceInviteCode,
  evaluateQuotaStatus,
  getUserByEmail,
  getWorkspaceActiveAllocatedTokens,
  getWorkspaceById,
  getWorkspaceByInviteCode,
  insertUser,
  SUPER_ADMIN_EMAIL,
} from '../../_shared/db';

export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) {
      return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);
    }

    const user = await authenticateRequest(request, env);
    if (!user) {
      return errorResponse('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 401);
    }

    const profile = await ensureSchemaAndProfile(env.DB);
    let workspace: WorkspaceRecord | null = null;
    if (user.workspace_id) {
      const found = await getWorkspaceById(env.DB, user.workspace_id);
      workspace = found ? await ensureWorkspaceInviteCode(env.DB, profile, found) : null;
    } else if (user.role === 'super_admin') {
      workspace = await ensureDefaultWorkspace(env.DB, profile);
    }

    const quotaStatus = evaluateQuotaStatus(user, workspace);
    return jsonResponse({
      user,
      workspace,
      quotaStatus,
      needsOnboarding: !user.workspace_id && user.role !== 'super_admin',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi đồng bộ phiên.';
    return errorResponse(msg, 500);
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const { env, request } = context;
    if (!env.DB) {
      return errorResponse('Chưa cấu hình D1 Database binding (DB).', 500);
    }

    const body = (await request.json().catch(() => null)) as {
      email?: string;
      name?: string;
      picture?: string;
      accessToken?: string;
      invite_code?: string;
    } | null;

    if (!body) {
      return errorResponse('Payload JSON không hợp lệ.', 400);
    }

    let email = (body.email || '').trim().toLowerCase();
    let name = (body.name || '').trim();
    let picture = (body.picture || '').trim();

    if (body.accessToken) {
      const verified = await verifyGoogleAccessToken(body.accessToken);
      if (!verified) {
        return errorResponse('Không thể xác thực Google access_token. Vui lòng đăng nhập lại.', 401);
      }
      email = verified.email;
      name = verified.name || name;
      picture = verified.picture || picture;
    }

    if (!email || !email.includes('@')) {
      return errorResponse('Thiếu địa chỉ email hợp lệ để đồng bộ tài khoản.', 400);
    }
    if (!name) name = email.split('@')[0];

    const profile = await ensureSchemaAndProfile(env.DB);
    const inviteCode = (body.invite_code || '').trim().toUpperCase();
    let user = await getUserByEmail(env.DB, email);

    let invitedWorkspace: WorkspaceRecord | null = null;
    if (inviteCode) {
      const candidate = await getWorkspaceByInviteCode(env.DB, inviteCode);
      if (candidate && candidate.status === 'active') {
        invitedWorkspace = candidate;
      }
    }

    if (!user) {
      const isSuperAdmin = email === SUPER_ADMIN_EMAIL;
      if (isSuperAdmin) {
        const defaultWs = await ensureDefaultWorkspace(env.DB, profile);
        user = await insertUser(env.DB, profile, {
          email,
          name,
          picture,
          role: 'super_admin',
          status: 'active',
          workspace_id: defaultWs.id,
          token_limit: Math.max(defaultWs.total_token_quota, DEFAULT_WORKSPACE_TOKEN_QUOTA),
        });
      } else if (invitedWorkspace) {
        // Auto-join workspace directly via valid Invite Link / Code
        const allocated = await getWorkspaceActiveAllocatedTokens(env.DB, invitedWorkspace.id);
        const remaining = Math.max(0, invitedWorkspace.total_token_quota - allocated);
        const safeLimit = Math.min(DEFAULT_MEMBER_TOKEN_LIMIT, remaining);

        user = await insertUser(env.DB, profile, {
          email,
          name,
          picture,
          role: 'member',
          status: 'active',
          workspace_id: invitedWorkspace.id,
          token_limit: safeLimit,
        });
      } else {
        // Brand-new user without workspace -> enters Onboarding screen
        user = await insertUser(env.DB, profile, {
          email,
          name,
          picture,
          role: 'member',
          status: 'active',
          workspace_id: null,
          token_limit: 0,
        });
      }
    } else {
      const sets: string[] = [];
      const vals: unknown[] = [];

      if (profile.userCols.has('name') && name) {
        sets.push('name = ?');
        vals.push(name);
      }
      if (profile.userCols.has('picture') && picture) {
        sets.push('picture = ?');
        vals.push(picture);
      } else if (profile.userCols.has('avatar_url') && picture) {
        sets.push('avatar_url = ?');
        vals.push(picture);
      }

      if (email === SUPER_ADMIN_EMAIL && user.role !== 'super_admin') {
        sets.push('role = ?');
        vals.push('super_admin');
        if (!user.workspace_id) {
          const defaultWs = await ensureDefaultWorkspace(env.DB, profile);
          sets.push('workspace_id = ?');
          vals.push(defaultWs.id);
        }
      } else if (!user.workspace_id && invitedWorkspace) {
        // Existing user without workspace clicked a valid invite link -> auto-join
        const allocated = await getWorkspaceActiveAllocatedTokens(
          env.DB,
          invitedWorkspace.id,
          user.id
        );
        const remaining = Math.max(0, invitedWorkspace.total_token_quota - allocated);
        const safeLimit = Math.min(DEFAULT_MEMBER_TOKEN_LIMIT, remaining);

        sets.push('workspace_id = ?', 'role = ?', 'token_limit = ?');
        vals.push(invitedWorkspace.id, 'member', safeLimit);
        if (profile.userCols.has('status')) {
          sets.push('status = ?');
          vals.push('active');
        }
      }

      if (profile.userCols.has('updated_at')) {
        sets.push("updated_at = datetime('now')");
      }

      if (sets.length > 0) {
        vals.push(user.id);
        await env.DB
          .prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`)
          .bind(...vals)
          .run();
        user = (await getUserByEmail(env.DB, email)) || user;
      }
    }

    let workspace: WorkspaceRecord | null = null;
    if (user.workspace_id) {
      const found = await getWorkspaceById(env.DB, user.workspace_id);
      workspace = found ? await ensureWorkspaceInviteCode(env.DB, profile, found) : null;
    } else if (user.role === 'super_admin') {
      workspace = await ensureDefaultWorkspace(env.DB, profile);
    }

    const quotaStatus = evaluateQuotaStatus(user, workspace);
    const sessionToken = await signSessionToken(user, env.AUTH_SECRET);

    return jsonResponse({
      user,
      workspace,
      quotaStatus,
      sessionToken,
      needsOnboarding: !user.workspace_id && user.role !== 'super_admin',
      joinedViaInvite: Boolean(invitedWorkspace && user.workspace_id === invitedWorkspace.id),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi đồng bộ tài khoản.';
    return errorResponse(msg, 500);
  }
}
