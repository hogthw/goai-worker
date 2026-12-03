import { Env } from './types';

export const DEFAULT_GAS_EMAIL_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbw4EmEfXusFWKDra0UqKx7IuoAHCDwO9jJeZz87aKmrPX3R_MXEWOqsoEh2i57ymeL9/exec';

export const GAS_EMAIL_SECRET = 'NOVA_AI_MAIL_2026';

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  recipients: string[];
  reason?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Shared email sender using Google Apps Script Webhook.
 * Never throws so workspace create/approve/join flows are never interrupted on network error.
 */
export async function sendEmailNotification(
  env: Env,
  params: {
    to: string | string[];
    subject: string;
    htmlBody: string;
  }
): Promise<EmailSendResult> {
  const rawList = Array.isArray(params.to) ? params.to : [params.to];
  const recipients = Array.from(
    new Set(
      rawList
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );

  if (recipients.length === 0) {
    return {
      sent: false,
      skipped: true,
      recipients: [],
      reason: 'Không có địa chỉ email người nhận hợp lệ.',
    };
  }

  const webhookUrl =
    (env.GAS_EMAIL_WEBHOOK_URL || '').trim() || DEFAULT_GAS_EMAIL_WEBHOOK_URL;

  try {
    const results = await Promise.all(
      recipients.map(async (recipientEmail) => {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          redirect: 'follow',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            secret: GAS_EMAIL_SECRET,
            to: recipientEmail,
            subject: params.subject,
            htmlBody: params.htmlBody,
          }),
        });

        if (!res.ok) {
          const text = await res.text().catch(() => `HTTP ${res.status}`);
          console.error('[GAS Email Webhook Error]', res.status, text.slice(0, 200));
          return { ok: false, reason: `Webhook HTTP ${res.status}` };
        }
        return { ok: true };
      })
    );

    const anySent = results.some((r) => r.ok);
    const firstErr = results.find((r) => !r.ok)?.reason;

    return {
      sent: anySent,
      recipients,
      reason: anySent ? undefined : firstErr || 'Không gửi được qua Google Apps Script Webhook.',
    };
  } catch (err) {
    console.error('[GAS Email Webhook Exception]', err);
    return {
      sent: false,
      recipients,
      reason: err instanceof Error ? err.message : 'Lỗi mạng khi gọi Google Apps Script Webhook.',
    };
  }
}

/** Event 1: New Workspace Created (status = 'pending') -> Notify Super Admin (hogthawne@gmail.com) */
export async function sendNewWorkspacePendingEmailToSuperAdmin(
  env: Env,
  params: {
    superAdminEmail: string;
    creatorName: string;
    creatorEmail: string;
    workspaceName: string;
    slug: string;
    inviteCode: string;
    packageLabel: string;
    requestedQuota: number;
    superAdminUrl: string;
  }
): Promise<EmailSendResult> {
  const safeWs = escapeHtml(params.workspaceName);
  const safeSlug = escapeHtml(params.slug);
  const safeCode = escapeHtml(params.inviteCode);
  const safeCreator = escapeHtml(params.creatorName);
  const safeEmail = escapeHtml(params.creatorEmail);
  const safePkg = escapeHtml(params.packageLabel);
  const safeUrl = escapeHtml(params.superAdminUrl);

  const htmlBody = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;border-radius:16px;border:1px solid #e2e8f0;">
      <div style="margin-bottom:14px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:12px;font-weight:700;">
          Workspace mới chờ Super Admin duyệt
        </span>
      </div>
      <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">
        Yêu cầu tạo Workspace: ${safeWs}
      </h2>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:14px 0;font-size:13px;line-height:1.7;color:#334155;">
        <div><strong>Người đăng ký:</strong> ${safeCreator} (${safeEmail})</div>
        <div><strong>Tên Workspace:</strong> ${safeWs}</div>
        <div><strong>Slug:</strong> <code>${safeSlug}</code> • <strong>Invite Code:</strong> <code>${safeCode}</code></div>
        <div><strong>Gói Token mong muốn:</strong> <strong style="color:#4f46e5;">${safePkg} (${params.requestedQuota.toLocaleString()} tokens)</strong></div>
      </div>
      <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#7c3aed;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
        Mở trang /super-admin để duyệt Workspace →
      </a>
    </div>
  `;

  return sendEmailNotification(env, {
    to: params.superAdminEmail,
    subject: `[GOAI WORKER Super Admin] Duyệt Workspace mới "${params.workspaceName}" (${params.packageLabel})`,
    htmlBody,
  });
}

/** Event 2A: Super Admin Approves Workspace -> Congratulate Workspace Creator / Admins */
export async function sendWorkspaceApprovedEmail(
  env: Env,
  params: {
    recipientEmails: string[];
    workspaceName: string;
    inviteCode: string;
    totalTokenQuota: number;
    workspaceUrl: string;
    adminPortalUrl: string;
  }
): Promise<EmailSendResult> {
  const safeWs = escapeHtml(params.workspaceName);
  const safeCode = escapeHtml(params.inviteCode);
  const safeWsUrl = escapeHtml(params.workspaceUrl);
  const safeAdminUrl = escapeHtml(params.adminPortalUrl);

  const htmlBody = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;border-radius:16px;border:1px solid #e2e8f0;">
      <div style="margin-bottom:14px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:12px;font-weight:700;">
          Chúc mừng — Workspace đã được kích hoạt!
        </span>
      </div>
      <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">
        Workspace "${safeWs}" đã sẵn sàng hoạt động
      </h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
        Super Admin đã phê duyệt yêu cầu khởi tạo Workspace của bạn. Tài khoản của bạn đã được kích hoạt với quyền <strong>Workspace Admin</strong>.
      </p>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:14px 0;font-size:13px;line-height:1.7;color:#334155;">
        <div><strong>Tổng hạn mức Token:</strong> <strong style="color:#059669;">${params.totalTokenQuota.toLocaleString()} tokens</strong></div>
        <div><strong>Mã mời thành viên (Invite Code):</strong> <code style="background:#eef2ff;color:#4338ca;padding:2px 8px;border-radius:6px;font-weight:700;">${safeCode}</code></div>
      </div>
      <div style="margin-top:18px;">
        <a href="${safeWsUrl}" style="display:inline-block;padding:11px 20px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;margin-right:8px;">
          Bắt đầu sử dụng ngay →
        </a>
        <a href="${safeAdminUrl}" style="display:inline-block;padding:11px 16px;background:#ffffff;color:#4f46e5;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;border:1px solid #c7d2fe;">
          Quản trị nhân sự
        </a>
      </div>
    </div>
  `;

  return sendEmailNotification(env, {
    to: params.recipientEmails,
    subject: `[GOAI WORKER] Chúc mừng! Workspace "${params.workspaceName}" đã được kích hoạt`,
    htmlBody,
  });
}

/** Event 2B: Super Admin Grants Extra Token Quota -> Congratulate Workspace Admins */
export async function sendWorkspaceQuotaUpgradedEmail(
  env: Env,
  params: {
    recipientEmails: string[];
    workspaceName: string;
    previousQuota: number;
    newQuota: number;
    workspaceUrl: string;
  }
): Promise<EmailSendResult> {
  const safeWs = escapeHtml(params.workspaceName);
  const safeUrl = escapeHtml(params.workspaceUrl);
  const addedTokens = Math.max(0, params.newQuota - params.previousQuota);

  const htmlBody = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;border-radius:16px;border:1px solid #e2e8f0;">
      <div style="margin-bottom:14px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:12px;font-weight:700;">
          Đã cấp thêm Token Quota
        </span>
      </div>
      <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">
        Chúc mừng! Workspace "${safeWs}" vừa được nâng hạn mức Token
      </h2>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:14px 0;font-size:13px;line-height:1.7;color:#334155;">
        <div><strong>Hạn mức trước đó:</strong> ${params.previousQuota.toLocaleString()} tokens</div>
        <div><strong>Cấp thêm:</strong> <strong style="color:#059669;">+${addedTokens.toLocaleString()} tokens</strong></div>
        <div><strong>Tổng hạn mức mới:</strong> <strong style="color:#4f46e5;">${params.newQuota.toLocaleString()} tokens</strong></div>
      </div>
      <p style="margin:0 0 18px;font-size:13px;color:#475569;">
        Bạn có thể tiếp tục trò chuyện hoặc phân bổ thêm hạn mức cho nhân sự trong trang Workspace Admin.
      </p>
      <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
        Mở GOAI WORKER →
      </a>
    </div>
  `;

  return sendEmailNotification(env, {
    to: params.recipientEmails,
    subject: `[GOAI WORKER] Workspace "${params.workspaceName}" vừa được cấp thêm +${addedTokens.toLocaleString()} tokens!`,
    htmlBody,
  });
}

/** Event 3: Member Requests to Join Existing Workspace -> Notify Workspace Admins */
export async function sendJoinRequestEmailToAdmins(
  env: Env,
  params: {
    adminEmails: string[];
    requesterName: string;
    requesterEmail: string;
    workspaceName: string;
    adminPortalUrl: string;
  }
): Promise<EmailSendResult> {
  const safeName = escapeHtml(params.requesterName);
  const safeEmail = escapeHtml(params.requesterEmail);
  const safeWs = escapeHtml(params.workspaceName);
  const safeUrl = escapeHtml(params.adminPortalUrl);

  const htmlBody = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;border-radius:16px;border:1px solid #e2e8f0;">
      <div style="margin-bottom:14px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#eef2ff;color:#4338ca;font-size:12px;font-weight:700;">
          Yêu cầu gia nhập Workspace
        </span>
      </div>
      <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">
        Nhân sự mới xin gia nhập ${safeWs}
      </h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
        <strong>${safeName}</strong> (<code style="background:#e2e8f0;padding:2px 6px;border-radius:6px;font-size:13px;">${safeEmail}</code>) vừa gửi yêu cầu xin tham gia Workspace <strong>${safeWs}</strong>.
      </p>
      <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#475569;">
        Vui lòng truy cập trang quản trị Workspace Admin để cấp hạn mức token và duyệt hoặc từ chối yêu cầu này.
      </p>
      <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
        Mở trang duyệt thành viên →
      </a>
    </div>
  `;

  return sendEmailNotification(env, {
    to: params.adminEmails,
    subject: `[GOAI WORKER] ${params.requesterName} xin gia nhập Workspace "${params.workspaceName}"`,
    htmlBody,
  });
}

/** Token Top-up / Package Upgrade Request -> Notify Super Admin */
export async function sendTokenTopupRequestEmailToSuperAdmin(
  env: Env,
  params: {
    superAdminEmail: string;
    requesterName: string;
    requesterEmail: string;
    workspaceName: string;
    workspaceId: string;
    currentUsed: number;
    currentQuota: number;
    packageLabel: string;
    packageTokens: number;
    contactPhone?: string;
    note?: string;
    superAdminUrl: string;
  }
): Promise<EmailSendResult> {
  const safeWs = escapeHtml(params.workspaceName);
  const safeWsId = escapeHtml(params.workspaceId);
  const safeReq = escapeHtml(params.requesterName);
  const safeEmail = escapeHtml(params.requesterEmail);
  const safePkg = escapeHtml(params.packageLabel);
  const safePhone = escapeHtml(params.contactPhone || 'Không cung cấp');
  const safeNote = escapeHtml(params.note || 'Không có ghi chú thêm');
  const safeUrl = escapeHtml(params.superAdminUrl);

  const htmlBody = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;border-radius:16px;border:1px solid #e2e8f0;">
      <div style="margin-bottom:14px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:12px;font-weight:700;">
          Yêu cầu nạp thêm Token / Nâng cấp gói
        </span>
      </div>
      <h2 style="margin:0 0 10px;font-size:18px;color:#0f172a;">
        ${safeWs} yêu cầu nâng cấp ${safePkg}
      </h2>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin:14px 0;font-size:13px;line-height:1.7;color:#334155;">
        <div><strong>Workspace:</strong> ${safeWs} (<code>${safeWsId}</code>)</div>
        <div><strong>Người gửi:</strong> ${safeReq} (${safeEmail})</div>
        <div><strong>SĐT / Zalo liên hệ:</strong> ${safePhone}</div>
        <div><strong>Sử dụng hiện tại:</strong> ${params.currentUsed.toLocaleString()} / ${params.currentQuota.toLocaleString()} tokens</div>
        <div><strong>Gói yêu cầu nạp thêm:</strong> <strong style="color:#059669;">${safePkg} (+${params.packageTokens.toLocaleString()} tokens)</strong></div>
        <div><strong>Ghi chú:</strong> ${safeNote}</div>
      </div>
      <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
        Mở Super Admin để cộng Token Quota →
      </a>
    </div>
  `;

  return sendEmailNotification(env, {
    to: params.superAdminEmail,
    subject: `[GOAI WORKER Nạp Token] ${params.workspaceName} yêu cầu gói ${params.packageLabel}`,
    htmlBody,
  });
}
