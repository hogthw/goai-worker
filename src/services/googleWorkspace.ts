import {
  CalendarEventActionPayload,
  DriveFileItem,
  DriveSearchActionPayload,
  GmailDraftActionPayload,
  GoogleDocActionPayload,
  GoogleSheetActionPayload,
  GoogleTaskActionPayload,
  GoogleWorkspaceActionPayload,
  GoogleWorkspaceSession,
  WorkspaceActionKind,
  WorkspaceActionResult,
} from '../types';

export const DEFAULT_GOOGLE_CLIENT_ID =
  '842597097788-q7mut0je2s2f2599r7qqipi6lebkf60k.apps.googleusercontent.com';

export const GOOGLE_CLIENT_ID: string =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim() || DEFAULT_GOOGLE_CLIENT_ID;

export const GOOGLE_PROFILE_SCOPES = ['openid', 'email', 'profile'] as const;

export const GOOGLE_WORKSPACE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/tasks',
] as const;

export const GOOGLE_WORKSPACE_SCOPE_STRING = GOOGLE_WORKSPACE_SCOPES.join(' ');
export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

const SESSION_STORAGE_KEY = 'novaai_google_workspace_session_v2';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Formal tool definitions describing all 6 Google Workspace capabilities */
export const GOOGLE_WORKSPACE_TOOLS = [
  {
    name: 'create_calendar_event',
    description: 'Tạo sự kiện/lịch họp mới trên Google Calendar (múi giờ Asia/Ho_Chi_Minh).',
  },
  {
    name: 'create_gmail_draft',
    description: 'Soạn và lưu bản nháp email tiếng Việt chuẩn UTF-8 vào Gmail.',
  },
  {
    name: 'search_drive_files',
    description: 'Tìm kiếm file và tài liệu trên Google Drive theo từ khóa.',
  },
  {
    name: 'create_google_doc',
    description: 'Tạo tài liệu Google Docs mới kèm nội dung hoàn chỉnh.',
  },
  {
    name: 'create_google_sheet',
    description: 'Tạo bảng tính Google Sheets mới kèm tiêu đề cột và các dòng dữ liệu.',
  },
  {
    name: 'create_google_task',
    description: 'Tạo việc cần làm (Task) mới trong Google Tasks.',
  },
] as const;

// ============================================================================
// Session Storage (In-session memory via sessionStorage)
// ============================================================================
export function isGoogleWorkspaceConnected(
  session: GoogleWorkspaceSession | null
): session is GoogleWorkspaceSession {
  if (!session || !session.accessToken) return false;
  return Date.now() < session.expiresAt - 10_000;
}

export function loadGoogleWorkspaceSession(): GoogleWorkspaceSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GoogleWorkspaceSession;
    if (!isGoogleWorkspaceConnected(parsed)) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveGoogleWorkspaceSession(session: GoogleWorkspaceSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore sessionStorage quota issues
  }
}

// ============================================================================
// Google Identity Services (GIS) Client-Side OAuth (All-in-One 6 Scopes)
// ============================================================================
function ensureGisLoaded(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity Services chỉ chạy trên trình duyệt.'));
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timeoutMs = 10_000;

    let script = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GIS_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const poll = () => {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        reject(
          new Error(
            'Không thể tải Google Identity Services (accounts.google.com/gsi/client). Vui lòng kiểm tra kết nối mạng hoặc trình chặn quảng cáo.'
          )
        );
        return;
      }
      window.setTimeout(poll, 120);
    };

    script.addEventListener(
      'error',
      () =>
        reject(
          new Error(
            'Lỗi khi nạp script Google Identity Services. Kiểm tra kết nối mạng của trình duyệt.'
          )
        ),
      { once: true }
    );

    poll();
  });
}

export async function connectGoogleWorkspace(
  forceConsent = false
): Promise<GoogleWorkspaceSession> {
  await ensureGisLoaded();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth2 client chưa sẵn sàng. Vui lòng thử lại.');
  }

  return new Promise<GoogleWorkspaceSession>((resolve, reject) => {
    let settled = false;

    const tokenClient = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_WORKSPACE_SCOPE_STRING,
      callback: (response) => {
        if (settled) return;
        settled = true;

        if (response.error || !response.access_token) {
          const detail = response.error_description || response.error || 'Từ chối cấp quyền';
          reject(new Error(`Đăng nhập Google không thành công: ${detail}`));
          return;
        }

        const expiresInSec = Number(response.expires_in) || 3599;
        const session: GoogleWorkspaceSession = {
          accessToken: response.access_token,
          expiresAt: Date.now() + expiresInSec * 1000,
          scope: response.scope || GOOGLE_WORKSPACE_SCOPE_STRING,
          enabled: true,
        };
        saveGoogleWorkspaceSession(session);
        resolve(session);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err?.type === 'popup_closed') {
          reject(new Error('Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.'));
          return;
        }
        if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'Trình duyệt đã chặn popup đăng nhập Google. Vui lòng cho phép popup cho trang này rồi thử lại.'
            )
          );
          return;
        }
        reject(new Error(err?.message || 'Không thể mở popup xác thực Google OAuth.'));
      },
    });

    tokenClient.requestAccessToken({ prompt: forceConsent ? 'consent' : '' });
  });
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<{
  email: string;
  name: string;
  picture: string;
}> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Không thể lấy thông tin tài khoản Google.');
  }
  const data = (await res.json()) as {
    email?: string;
    name?: string;
    picture?: string;
  };
  if (!data.email) {
    throw new Error('Tài khoản Google không cung cấp địa chỉ email.');
  }
  return {
    email: data.email.trim().toLowerCase(),
    name: (data.name || data.email.split('@')[0]).trim(),
    picture: (data.picture || '').trim(),
  };
}

export async function signInWithGoogleAccount(): Promise<{
  accessToken: string;
  email: string;
  name: string;
  picture: string;
}> {
  await ensureGisLoaded();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth2 client chưa sẵn sàng. Vui lòng thử lại.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const tokenClient = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_PROFILE_SCOPES.join(' '),
      callback: (response) => {
        if (settled) return;
        settled = true;
        if (response.error || !response.access_token) {
          reject(
            new Error(
              `Đăng nhập Google thất bại: ${response.error_description || response.error || 'Từ chối cấp quyền'}`
            )
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err?.type === 'popup_closed') {
          reject(new Error('Bạn đã đóng cửa sổ đăng nhập Google.'));
          return;
        }
        reject(new Error(err?.message || 'Không thể mở popup đăng nhập Google.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });

  const profile = await fetchGoogleUserProfile(accessToken);
  return { accessToken, ...profile };
}

export function disconnectGoogleWorkspace(accessToken?: string): void {
  saveGoogleWorkspaceSession(null);
  try {
    if (accessToken && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(accessToken);
    }
  } catch {
    // Ignore revoke failure
  }
}

// ============================================================================
// Vietnam Timezone (Asia/Ho_Chi_Minh) Helpers
// ============================================================================
export function getVietnamDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
  timeStr: string;
  isoStr: string;
  weekdayVi: string;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';

  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const rawHour = Number(get('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get('minute'));
  const second = Number(get('second'));

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;
  const timeStr = `${pad(hour)}:${pad(minute)}`;
  const isoStr = `${dateStr}T${pad(hour)}:${pad(minute)}:${pad(second)}+07:00`;

  const weekdayVi = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    weekday: 'long',
  }).format(date);

  return { year, month, day, hour, minute, second, dateStr, timeStr, isoStr, weekdayVi };
}

export function normalizeVietnamIsoDateTime(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return getVietnamDateParts().isoStr;

  if (/([+-]\d{2}:\d{2}|Z)$/i.test(trimmed)) {
    return trimmed;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T09:00:00+07:00`;
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00+07:00`;
  }

  const spaceNormalized = trimmed.replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(spaceNormalized)) {
    return `${spaceNormalized}:00+07:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(spaceNormalized)) {
    return `${spaceNormalized}+07:00`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getVietnamDateParts(parsed).isoStr;
  }
  return getVietnamDateParts().isoStr;
}

export function addMinutesToVietnamIso(startIso: string, minutes: number): string {
  const normalized = normalizeVietnamIsoDateTime(startIso);
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return getVietnamDateParts(new Date(Date.now() + minutes * 60_000)).isoStr;
  }
  const endDate = new Date(parsed.getTime() + minutes * 60_000);
  return getVietnamDateParts(endDate).isoStr;
}

export function formatVietnamDateTimeRange(startIso?: string, endIso?: string): string {
  if (!startIso) return '';
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return startIso;

  const timeFmt = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateFmt = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const startTime = timeFmt.format(start);
  const startDate = dateFmt.format(start);

  if (!endIso) {
    return `${startTime} • ${startDate}`;
  }

  const end = new Date(endIso);
  if (Number.isNaN(end.getTime())) {
    return `${startTime} • ${startDate}`;
  }

  const endTime = timeFmt.format(end);
  const endDate = dateFmt.format(end);

  if (startDate === endDate) {
    return `${startTime} – ${endTime} • ${startDate}`;
  }
  return `${startTime} (${startDate}) → ${endTime} (${endDate})`;
}

export function formatVietnamShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

// ============================================================================
// AI Tool Definitions & Structured Action System Prompt
// ============================================================================
export function buildGoogleWorkspaceSystemPrompt(): string {
  const now = getVietnamDateParts(new Date());
  const tomorrow = getVietnamDateParts(new Date(Date.now() + 24 * 60 * 60 * 1000));

  return [
    '',
    '---',
    '### PLUGIN GOOGLE WORKSPACE ALL-IN-ONE (FULL) ĐANG BẬT',
    `Thời gian hiện tại (múi giờ Việt Nam ${VN_TIMEZONE}, UTC+07:00): ${now.weekdayVi}, ${now.dateStr} lúc ${now.timeStr} (${now.isoStr}).`,
    `Ngày mai theo giờ Việt Nam là: ${tomorrow.weekdayVi}, ${tomorrow.dateStr}.`,
    '',
    'Bạn được trang bị 6 công cụ Google Workspace chạy trực tiếp trên tài khoản của người dùng. Khi và CHỈ KHI người dùng ra lệnh liên quan đến một trong các tác vụ sau (đặt lịch, soạn email, tìm tài liệu Drive, tạo Google Docs, tạo Google Sheets, tạo việc cần làm Tasks), hãy trả lời ngắn gọn bằng tiếng Việt VÀ đính kèm khối mã có nhãn `google_workspace_action` chứa JSON hợp lệ (không thêm comment trong JSON):',
    '',
    '1) Đặt lịch trên Google Calendar (`create_calendar_event`):',
    '```google_workspace_action',
    '{',
    '  "action": "create_calendar_event",',
    '  "summary": "Tiêu đề cuộc họp",',
    '  "startDateTime": "YYYY-MM-DDTHH:mm:ss+07:00",',
    '  "endDateTime": "YYYY-MM-DDTHH:mm:ss+07:00",',
    '  "timeZone": "Asia/Ho_Chi_Minh",',
    '  "description": "Mô tả chi tiết cuộc họp",',
    '  "location": "Google Meet hoặc địa điểm",',
    '  "attendees": ["email1@example.com"]',
    '}',
    '```',
    '- Mặc định thời lượng 60 phút nếu người dùng không nêu giờ kết thúc. Luôn dùng offset `+07:00`.',
    '',
    '2) Soạn bản nháp Gmail (`create_gmail_draft`):',
    '```google_workspace_action',
    '{',
    '  "action": "create_gmail_draft",',
    '  "to": ["nguoinhan@example.com"],',
    '  "cc": [],',
    '  "subject": "Tiêu đề email chuyên nghiệp",',
    '  "body": "Nội dung email đầy đủ, xuống dòng bằng \\n."',
    '}',
    '```',
    '',
    '3) Tìm kiếm file/tài liệu trên Google Drive (`search_drive_files`):',
    '```google_workspace_action',
    '{',
    '  "action": "search_drive_files",',
    '  "query": "từ khóa ngắn gọn cần tìm (hoặc chuỗi rỗng để xem file gần đây)",',
    '  "maxResults": 8',
    '}',
    '```',
    '',
    '4) Tạo tài liệu Google Docs mới (`create_google_doc`):',
    '```google_workspace_action',
    '{',
    '  "action": "create_google_doc",',
    '  "title": "Tiêu đề tài liệu Google Docs",',
    '  "content": "Nội dung văn bản đầy đủ, có bố cục rõ ràng để ghi vào tài liệu Google Docs (xuống dòng bằng \\n)."',
    '}',
    '```',
    '',
    '5) Tạo bảng tính Google Sheets mới (`create_google_sheet`):',
    '```google_workspace_action',
    '{',
    '  "action": "create_google_sheet",',
    '  "title": "Tên bảng tính Google Sheets",',
    '  "sheetName": "Dữ liệu",',
    '  "headers": ["Cột 1", "Cột 2", "Cột 3"],',
    '  "rows": [',
    '    ["Giá trị 1A", "Giá trị 1B", "Giá trị 1C"],',
    '    ["Giá trị 2A", "Giá trị 2B", "Giá trị 2C"]',
    '  ]',
    '}',
    '```',
    '',
    '6) Tạo việc cần làm trên Google Tasks (`create_google_task`):',
    '```google_workspace_action',
    '{',
    '  "action": "create_google_task",',
    '  "title": "Tên công việc cần làm",',
    '  "notes": "Ghi chú chi tiết (tùy chọn)",',
    '  "due": "YYYY-MM-DDTHH:mm:ss+07:00"',
    '}',
    '```',
    '',
    'Lưu ý quan trọng:',
    '- Chỉ tạo khối `google_workspace_action` khi người dùng thực sự muốn thực hiện hành động Google Workspace.',
    '- Với yêu cầu tạo Docs hoặc Sheets từ nội dung đã trao đổi ở các tin nhắn trước, hãy tổng hợp nội dung đầy đủ đưa thẳng vào `content` hoặc `headers` + `rows`.',
  ].join('\n');
}

function sanitizeEmailList(list: unknown): string[] {
  if (typeof list === 'string') {
    return list
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter((s) => EMAIL_REGEX.test(s));
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object' && 'email' in item) {
        return String((item as { email?: unknown }).email || '').trim();
      }
      return '';
    })
    .filter((s) => EMAIL_REGEX.test(s));
}

function sanitizeStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => String(item ?? '').trim());
}

function sanitizeRows(rows: unknown): string[][] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => Array.isArray(r))
    .map((r) => (r as unknown[]).map((cell) => String(cell ?? '')));
}

function parseActionObject(rawJson: string): GoogleWorkspaceActionPayload | null {
  try {
    const cleaned = rawJson.trim().replace(/,\s*([}\]])/g, '$1');
    const obj = JSON.parse(cleaned) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') return null;

    if (obj.action === 'create_calendar_event') {
      const summary = String(obj.summary || obj.title || 'Cuộc họp mới').trim();
      const startDateTime = normalizeVietnamIsoDateTime(
        String(obj.startDateTime || obj.start || obj.startTime || '')
      );
      let endDateTime =
        obj.endDateTime || obj.end || obj.endTime
          ? normalizeVietnamIsoDateTime(String(obj.endDateTime || obj.end || obj.endTime))
          : addMinutesToVietnamIso(startDateTime, 60);

      const startMs = new Date(startDateTime).getTime();
      const endMs = new Date(endDateTime).getTime();
      if (Number.isNaN(endMs) || endMs <= startMs) {
        endDateTime = addMinutesToVietnamIso(startDateTime, 60);
      }

      return {
        action: 'create_calendar_event',
        summary,
        startDateTime,
        endDateTime,
        timeZone: String(obj.timeZone || VN_TIMEZONE),
        description: obj.description ? String(obj.description).trim() : '',
        location: obj.location ? String(obj.location).trim() : '',
        attendees: sanitizeEmailList(obj.attendees),
      };
    }

    if (obj.action === 'create_gmail_draft') {
      const subject = String(obj.subject || 'Bản nháp email từ GOAI WORKER').trim();
      const body = String(obj.body || obj.content || '').trim();
      return {
        action: 'create_gmail_draft',
        to: sanitizeEmailList(obj.to),
        cc: sanitizeEmailList(obj.cc),
        subject,
        body,
      };
    }

    if (obj.action === 'search_drive_files') {
      const query = String(obj.query ?? obj.keyword ?? '').trim();
      const maxResults = Math.min(20, Math.max(1, Number(obj.maxResults) || 8));
      return {
        action: 'search_drive_files',
        query,
        maxResults,
      };
    }

    if (obj.action === 'create_google_doc') {
      const title = String(obj.title || 'Tài liệu mới từ GOAI WORKER').trim();
      const content = String(obj.content || obj.body || '').trim();
      return {
        action: 'create_google_doc',
        title,
        content,
      };
    }

    if (obj.action === 'create_google_sheet') {
      const title = String(obj.title || 'Bảng tính mới từ GOAI WORKER').trim();
      const sheetName = String(obj.sheetName || 'Trang tính 1').trim() || 'Trang tính 1';
      const headers = sanitizeStringArray(obj.headers);
      const rows = sanitizeRows(obj.rows);
      return {
        action: 'create_google_sheet',
        title,
        sheetName,
        headers: headers.length > 0 ? headers : undefined,
        rows,
      };
    }

    if (obj.action === 'create_google_task') {
      const title = String(obj.title || obj.summary || 'Công việc mới').trim();
      const notes = obj.notes || obj.description ? String(obj.notes || obj.description).trim() : '';
      const due = obj.due ? normalizeVietnamIsoDateTime(String(obj.due)) : undefined;
      return {
        action: 'create_google_task',
        title,
        notes,
        due,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function extractGoogleWorkspaceActions(rawContent: string): {
  cleanedContent: string;
  actions: GoogleWorkspaceActionPayload[];
} {
  const actions: GoogleWorkspaceActionPayload[] = [];
  const blockRegex = /```(?:google_workspace_action|json)\s*([\s\S]*?)```/gi;

  const cleanedContent = rawContent
    .replace(blockRegex, (fullMatch, jsonBody: string) => {
      const parsed = parseActionObject(jsonBody);
      if (parsed) {
        actions.push(parsed);
        return '';
      }
      return fullMatch;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanedContent, actions };
}

/** Hide incomplete or complete `google_workspace_action` fenced blocks while streaming */
export function sanitizeStreamingWorkspaceContent(content: string): string {
  return content
    .replace(/```google_workspace_action[\s\S]*?```/gi, '')
    .replace(/```google_workspace_action[\s\S]*$/gi, '')
    .trimEnd();
}

export function getActionKind(payload: GoogleWorkspaceActionPayload): WorkspaceActionKind {
  switch (payload.action) {
    case 'create_calendar_event':
      return 'calendar_event';
    case 'create_gmail_draft':
      return 'gmail_draft';
    case 'search_drive_files':
      return 'drive_search';
    case 'create_google_doc':
      return 'google_doc';
    case 'create_google_sheet':
      return 'google_sheet';
    case 'create_google_task':
      return 'google_task';
  }
}

export function buildPendingWorkspaceAction(
  payload: GoogleWorkspaceActionPayload,
  id: string
): WorkspaceActionResult {
  const kind = getActionKind(payload);
  switch (payload.action) {
    case 'create_calendar_event':
      return {
        id,
        kind,
        status: 'executing',
        summary: payload.summary,
        startDateTime: payload.startDateTime,
        endDateTime: payload.endDateTime,
        timeZone: payload.timeZone,
      };
    case 'create_gmail_draft':
      return { id, kind, status: 'executing', subject: payload.subject, to: payload.to };
    case 'search_drive_files':
      return { id, kind, status: 'executing', searchQuery: payload.query };
    case 'create_google_doc':
      return { id, kind, status: 'executing', title: payload.title };
    case 'create_google_sheet':
      return { id, kind, status: 'executing', title: payload.title, sheetName: payload.sheetName };
    case 'create_google_task':
      return { id, kind, status: 'executing', title: payload.title, due: payload.due };
  }
}

// ============================================================================
// Direct Client-Side Google Workspace REST API Executors
// ============================================================================
function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function utf8ToBase64Url(str: string): string {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeSubject(subject: string): string {
  return `=?UTF-8?B?${utf8ToBase64(subject)}?=`;
}

function buildGmailComposeUrl(payload: GmailDraftActionPayload): string {
  const params = new URLSearchParams({ view: 'cm', fs: '1' });
  if (payload.to?.length) params.set('to', payload.to.join(','));
  if (payload.cc?.length) params.set('cc', payload.cc.join(','));
  if (payload.subject) params.set('su', payload.subject);
  if (payload.body) params.set('body', payload.body.slice(0, 1500));
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  payload: CalendarEventActionPayload
): Promise<WorkspaceActionResult> {
  const actionId = `gcal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const requestBody: Record<string, unknown> = {
    summary: payload.summary,
    start: {
      dateTime: payload.startDateTime,
      timeZone: payload.timeZone || VN_TIMEZONE,
    },
    end: {
      dateTime: payload.endDateTime,
      timeZone: payload.timeZone || VN_TIMEZONE,
    },
  };

  if (payload.description) requestBody.description = payload.description;
  if (payload.location) requestBody.location = payload.location;
  if (payload.attendees && payload.attendees.length > 0) {
    requestBody.attendees = payload.attendees.map((email) => ({ email }));
  }

  try {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      }
    );

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const needsReconnect = res.status === 401 || res.status === 403;
      const apiMsg = errJson?.error?.message || `HTTP ${res.status}`;
      return {
        id: actionId,
        kind: 'calendar_event',
        status: 'error',
        summary: payload.summary,
        startDateTime: payload.startDateTime,
        endDateTime: payload.endDateTime,
        timeZone: payload.timeZone || VN_TIMEZONE,
        needsReconnect,
        errorMessage: needsReconnect
          ? 'Phiên Google đã hết hạn hoặc thiếu quyền Calendar. Vui lòng kết nối lại Google Workspace (Full).'
          : `Không thể tạo sự kiện Google Calendar (${apiMsg}).`,
      };
    }

    const data = await res.json();
    return {
      id: actionId,
      kind: 'calendar_event',
      status: 'success',
      summary: data.summary || payload.summary,
      startDateTime: data.start?.dateTime || payload.startDateTime,
      endDateTime: data.end?.dateTime || payload.endDateTime,
      timeZone: data.start?.timeZone || payload.timeZone || VN_TIMEZONE,
      location: data.location || payload.location,
      description: data.description || payload.description,
      attendees: payload.attendees,
      externalUrl: data.htmlLink || 'https://calendar.google.com/calendar/u/0/r',
      resourceId: data.id,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi mạng không xác định';
    return {
      id: actionId,
      kind: 'calendar_event',
      status: 'error',
      summary: payload.summary,
      errorMessage: `Lỗi kết nối tới Google Calendar API: ${msg}`,
    };
  }
}

export async function createGmailDraft(
  accessToken: string,
  payload: GmailDraftActionPayload
): Promise<WorkspaceActionResult> {
  const actionId = `gmail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const composeUrl = buildGmailComposeUrl(payload);

  const headers: string[] = [];
  if (payload.to && payload.to.length > 0) headers.push(`To: ${payload.to.join(', ')}`);
  if (payload.cc && payload.cc.length > 0) headers.push(`Cc: ${payload.cc.join(', ')}`);
  headers.push(`Subject: ${encodeMimeSubject(payload.subject || '(Không có tiêu đề)')}`);
  headers.push('MIME-Version: 1.0');
  headers.push('Content-Type: text/plain; charset="UTF-8"');
  headers.push('Content-Transfer-Encoding: base64');

  const rawMime = `${headers.join('\r\n')}\r\n\r\n${utf8ToBase64(payload.body || '')}`;
  const rawBase64Url = utf8ToBase64Url(rawMime);

  try {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: { raw: rawBase64Url } }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const needsReconnect = res.status === 401 || res.status === 403;
      const apiMsg = errJson?.error?.message || `HTTP ${res.status}`;
      return {
        id: actionId,
        kind: 'gmail_draft',
        status: 'error',
        to: payload.to,
        cc: payload.cc,
        subject: payload.subject,
        body: payload.body,
        composeUrl,
        needsReconnect,
        errorMessage: needsReconnect
          ? 'Phiên Google đã hết hạn hoặc thiếu quyền Gmail Compose. Vui lòng kết nối lại Google Workspace (Full).'
          : `Không thể tạo bản nháp Gmail (${apiMsg}).`,
      };
    }

    const data = await res.json();
    const messageId = data?.message?.id;
    const externalUrl = messageId
      ? `https://mail.google.com/mail/u/0/#drafts?compose=${encodeURIComponent(messageId)}`
      : 'https://mail.google.com/mail/u/0/#drafts';

    return {
      id: actionId,
      kind: 'gmail_draft',
      status: 'success',
      to: payload.to,
      cc: payload.cc,
      subject: payload.subject,
      body: payload.body,
      externalUrl,
      composeUrl,
      resourceId: data.id,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi mạng không xác định';
    return {
      id: actionId,
      kind: 'gmail_draft',
      status: 'error',
      subject: payload.subject,
      composeUrl,
      errorMessage: `Lỗi kết nối tới Gmail API: ${msg}`,
    };
  }
}

export async function searchGoogleDriveFiles(
  accessToken: string,
  payload: DriveSearchActionPayload
): Promise<WorkspaceActionResult> {
  const actionId = `gdrive-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const keyword = payload.query.trim();
  const escaped = keyword.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = keyword
    ? `trashed = false and (name contains '${escaped}' or fullText contains '${escaped}')`
    : 'trashed = false';

  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime,owners(displayName))',
    orderBy: 'modifiedTime desc',
    pageSize: String(payload.maxResults || 8),
  });

  try {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const needsReconnect = res.status === 401 || res.status === 403;
      const apiMsg = errJson?.error?.message || `HTTP ${res.status}`;
      return {
        id: actionId,
        kind: 'drive_search',
        status: 'error',
        searchQuery: keyword,
        needsReconnect,
        errorMessage: needsReconnect
          ? 'Phiên Google đã hết hạn hoặc thiếu quyền Google Drive. Vui lòng bấm kết nối lại Google Workspace (Full).'
          : `Không thể tìm tài liệu trên Google Drive (${apiMsg}).`,
      };
    }

    const data = await res.json();
    const rawFiles = Array.isArray(data.files) ? data.files : [];
    const files: DriveFileItem[] = rawFiles.map(
      (f: {
        id: string;
        name: string;
        mimeType?: string;
        webViewLink?: string;
        modifiedTime?: string;
        owners?: Array<{ displayName?: string }>;
      }) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType || 'application/octet-stream',
        webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
        modifiedTime: f.modifiedTime,
        ownerName: f.owners?.[0]?.displayName,
      })
    );

    const driveSearchUrl = keyword
      ? `https://drive.google.com/drive/search?q=${encodeURIComponent(keyword)}`
      : 'https://drive.google.com/drive/my-drive';

    return {
      id: actionId,
      kind: 'drive_search',
      status: 'success',
      searchQuery: keyword,
      files,
      externalUrl: driveSearchUrl,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi mạng không xác định';
    return {
      id: actionId,
      kind: 'drive_search',
      status: 'error',
      searchQuery: keyword,
      errorMessage: `Lỗi kết nối tới Google Drive API: ${msg}`,
    };
  }
}

export async function createGoogleDoc(
  accessToken: string,
  payload: GoogleDocActionPayload
): Promise<WorkspaceActionResult> {
  const actionId = `gdoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: payload.title }),
    });

    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      const needsReconnect = createRes.status === 401 || createRes.status === 403;
      const apiMsg = errJson?.error?.message || `HTTP ${createRes.status}`;
      return {
        id: actionId,
        kind: 'google_doc',
        status: 'error',
        title: payload.title,
        needsReconnect,
        errorMessage: needsReconnect
          ? 'Phiên Google đã hết hạn hoặc thiếu quyền Google Docs. Vui lòng kết nối lại Google Workspace (Full).'
          : `Không thể tạo tài liệu Google Docs (${apiMsg}).`,
      };
    }

    const doc = await createRes.json();
    const documentId: string = doc.documentId;

    if (payload.content.trim()) {
      const updateRes = await fetch(
        `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [
              {
                insertText: {
                  location: { index: 1 },
                  text: payload.content,
                },
              },
            ],
          }),
        }
      );

      if (!updateRes.ok) {
        const errJson = await updateRes.json().catch(() => ({}));
        const apiMsg = errJson?.error?.message || `HTTP ${updateRes.status}`;
        return {
          id: actionId,
          kind: 'google_doc',
          status: 'error',
          title: payload.title,
          externalUrl: `https://docs.google.com/document/d/${documentId}/edit`,
          errorMessage: `Đã tạo file Docs nhưng không thể ghi nội dung (${apiMsg}).`,
        };
      }
    }

    return {
      id: actionId,
      kind: 'google_doc',
      status: 'success',
      title: doc.title || payload.title,
      contentPreview: payload.content,
      externalUrl: `https://docs.google.com/document/d/${documentId}/edit`,
      resourceId: documentId,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi mạng không xác định';
    return {
      id: actionId,
      kind: 'google_doc',
      status: 'error',
      title: payload.title,
      errorMessage: `Lỗi kết nối tới Google Docs API: ${msg}`,
    };
  }
}

export async function createGoogleSheet(
  accessToken: string,
  payload: GoogleSheetActionPayload
): Promise<WorkspaceActionResult> {
  const actionId = `gsheet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const sheetName = payload.sheetName?.trim() || 'Trang tính 1';

  try {
    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title: payload.title },
        sheets: [{ properties: { title: sheetName } }],
      }),
    });

    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      const needsReconnect = createRes.status === 401 || createRes.status === 403;
      const apiMsg = errJson?.error?.message || `HTTP ${createRes.status}`;
      return {
        id: actionId,
        kind: 'google_sheet',
        status: 'error',
        title: payload.title,
        needsReconnect,
        errorMessage: needsReconnect
          ? 'Phiên Google đã hết hạn hoặc thiếu quyền Google Sheets. Vui lòng kết nối lại Google Workspace (Full).'
          : `Không thể tạo bảng tính Google Sheets (${apiMsg}).`,
      };
    }

    const sheet = await createRes.json();
    const spreadsheetId: string = sheet.spreadsheetId;
    const spreadsheetUrl: string =
      sheet.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

    const allValues: string[][] = [];
    if (payload.headers && payload.headers.length > 0) {
      allValues.push(payload.headers);
    }
    if (payload.rows && payload.rows.length > 0) {
      allValues.push(...payload.rows);
    }

    if (allValues.length > 0) {
      const escapedSheetName = sheetName.replace(/'/g, "''");
      const range = encodeURIComponent(`'${escapedSheetName}'!A1`);
      const writeRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${range}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: allValues }),
        }
      );

      if (!writeRes.ok) {
        const errJson = await writeRes.json().catch(() => ({}));
        const apiMsg = errJson?.error?.message || `HTTP ${writeRes.status}`;
        return {
          id: actionId,
          kind: 'google_sheet',
          status: 'error',
          title: payload.title,
          externalUrl: spreadsheetUrl,
          errorMessage: `Đã tạo file Sheets nhưng không thể ghi dữ liệu (${apiMsg}).`,
        };
      }
    }

    const maxCols = allValues.reduce((acc, r) => Math.max(acc, r.length), 0);

    return {
      id: actionId,
      kind: 'google_sheet',
      status: 'success',
      title: sheet.properties?.title || payload.title,
      sheetName,
      sheetHeaders: payload.headers,
      sheetRows: payload.rows,
      rowCount: allValues.length,
      columnCount: maxCols,
      externalUrl: spreadsheetUrl,
      resourceId: spreadsheetId,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi mạng không xác định';
    return {
      id: actionId,
      kind: 'google_sheet',
      status: 'error',
      title: payload.title,
      errorMessage: `Lỗi kết nối tới Google Sheets API: ${msg}`,
    };
  }
}

export async function createGoogleTask(
  accessToken: string,
  payload: GoogleTaskActionPayload
): Promise<WorkspaceActionResult> {
  const actionId = `gtask-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const body: Record<string, unknown> = {
    title: payload.title,
  };
  if (payload.notes) body.notes = payload.notes;
  if (payload.due) {
    const d = new Date(normalizeVietnamIsoDateTime(payload.due));
    if (!Number.isNaN(d.getTime())) {
      body.due = d.toISOString();
    }
  }

  try {
    const res = await fetch('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const needsReconnect = res.status === 401 || res.status === 403;
      const apiMsg = errJson?.error?.message || `HTTP ${res.status}`;
      return {
        id: actionId,
        kind: 'google_task',
        status: 'error',
        title: payload.title,
        needsReconnect,
        errorMessage: needsReconnect
          ? 'Phiên Google đã hết hạn hoặc thiếu quyền Google Tasks. Vui lòng kết nối lại Google Workspace (Full).'
          : `Không thể tạo việc cần làm trên Google Tasks (${apiMsg}).`,
      };
    }

    const data = await res.json();
    return {
      id: actionId,
      kind: 'google_task',
      status: 'success',
      title: data.title || payload.title,
      notes: data.notes || payload.notes,
      due: data.due || payload.due,
      externalUrl: 'https://tasks.google.com/',
      resourceId: data.id,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi mạng không xác định';
    return {
      id: actionId,
      kind: 'google_task',
      status: 'error',
      title: payload.title,
      errorMessage: `Lỗi kết nối tới Google Tasks API: ${msg}`,
    };
  }
}

export async function executeGoogleWorkspaceAction(
  accessToken: string,
  payload: GoogleWorkspaceActionPayload
): Promise<WorkspaceActionResult> {
  switch (payload.action) {
    case 'create_calendar_event':
      return createGoogleCalendarEvent(accessToken, payload);
    case 'create_gmail_draft':
      return createGmailDraft(accessToken, payload);
    case 'search_drive_files':
      return searchGoogleDriveFiles(accessToken, payload);
    case 'create_google_doc':
      return createGoogleDoc(accessToken, payload);
    case 'create_google_sheet':
      return createGoogleSheet(accessToken, payload);
    case 'create_google_task':
      return createGoogleTask(accessToken, payload);
  }
}
