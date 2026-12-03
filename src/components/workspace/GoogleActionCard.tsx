import React from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderSearch,
  Loader2,
  Mail,
  MapPin,
  Plug,
  Send,
  Users,
} from 'lucide-react';
import { WorkspaceActionResult } from '../../types';
import {
  formatVietnamDateTimeRange,
  formatVietnamShortDate,
  VN_TIMEZONE,
} from '../../services/googleWorkspace';

interface GoogleActionCardProps {
  action: WorkspaceActionResult;
  onOpenPlugins?: () => void;
}

function getDriveFileTypeInfo(mimeType: string): {
  label: string;
  badgeClass: string;
  icon: React.ReactNode;
} {
  if (mimeType === 'application/vnd.google-apps.document') {
    return {
      label: 'Google Docs',
      badgeClass: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
      icon: <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />,
    };
  }
  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return {
      label: 'Google Sheets',
      badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
      icon: (
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
      ),
    };
  }
  if (mimeType === 'application/vnd.google-apps.presentation') {
    return {
      label: 'Google Slides',
      badgeClass: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
      icon: <File className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />,
    };
  }
  if (mimeType === 'application/vnd.google-apps.folder') {
    return {
      label: 'Thư mục',
      badgeClass: 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      icon: <Folder className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />,
    };
  }
  if (mimeType === 'application/pdf') {
    return {
      label: 'PDF',
      badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
      icon: <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />,
    };
  }
  return {
    label: 'Tệp Drive',
    badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    icon: <File className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />,
  };
}

const EXECUTING_LABELS: Record<WorkspaceActionResult['kind'], string> = {
  calendar_event: 'Đang tạo sự kiện trên Google Calendar...',
  gmail_draft: 'Đang lưu bản nháp vào Gmail...',
  drive_search: 'Đang tìm kiếm tài liệu trên Google Drive...',
  google_doc: 'Đang tạo và ghi nội dung Google Docs...',
  google_sheet: 'Đang tạo và ghi dữ liệu Google Sheets...',
  google_task: 'Đang thêm việc cần làm vào Google Tasks...',
};

const ERROR_LABELS: Record<WorkspaceActionResult['kind'], string> = {
  calendar_event: 'Không thể tạo sự kiện Google Calendar',
  gmail_draft: 'Không thể tạo bản nháp Gmail',
  drive_search: 'Không thể tìm kiếm trên Google Drive',
  google_doc: 'Không thể tạo tài liệu Google Docs',
  google_sheet: 'Không thể tạo bảng tính Google Sheets',
  google_task: 'Không thể tạo việc cần làm Google Tasks',
};

export const GoogleActionCard: React.FC<GoogleActionCardProps> = ({
  action,
  onOpenPlugins,
}) => {
  if (action.status === 'executing') {
    const subLabel =
      action.summary ||
      action.subject ||
      action.title ||
      (action.searchQuery ? `Từ khóa: "${action.searchQuery}"` : 'Đang xử lý...');

    return (
      <div className="mt-3 p-3.5 rounded-xl border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/60 dark:bg-indigo-950/30 flex items-center gap-3 animate-fade-in">
        <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
            {EXECUTING_LABELS[action.kind]}
          </div>
          <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80 truncate">
            {subLabel}
          </div>
        </div>
      </div>
    );
  }

  if (action.status === 'error') {
    return (
      <div className="mt-3 p-3.5 rounded-xl border border-rose-200/85 dark:border-rose-900/70 bg-rose-50/75 dark:bg-rose-950/30 space-y-2.5 animate-fade-in">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-xs font-semibold text-rose-800 dark:text-rose-200">
              {ERROR_LABELS[action.kind]}
            </div>
            <p className="text-xs text-rose-700/90 dark:text-rose-300/90 leading-relaxed">
              {action.errorMessage}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenPlugins && (
            <button
              type="button"
              onClick={onOpenPlugins}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/60 dark:hover:bg-rose-950 transition-colors"
            >
              <Plug className="w-3.5 h-3.5" />
              <span>
                {action.needsReconnect
                  ? 'Kết nối lại Google Workspace (Full)'
                  : 'Mở cài đặt Công cụ (Plugins)'}
              </span>
            </button>
          )}
          {action.kind === 'gmail_draft' && action.composeUrl && (
            <a
              href={action.composeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
            >
              <Send className="w-3 h-3" />
              <span>Mở form soạn Gmail</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>
    );
  }

  // 1) Google Calendar Event Card
  if (action.kind === 'calendar_event') {
    const formattedRange = formatVietnamDateTimeRange(
      action.startDateTime,
      action.endDateTime
    );

    return (
      <div className="mt-3.5 rounded-2xl border border-blue-200/85 dark:border-blue-800/70 bg-gradient-to-br from-blue-50/80 via-white to-emerald-50/50 dark:from-blue-950/40 dark:via-slate-900 dark:to-emerald-950/20 overflow-hidden shadow-soft animate-fade-in">
        <div className="px-4 py-2.5 border-b border-blue-200/60 dark:border-blue-800/60 flex items-center justify-between gap-2 bg-blue-50/70 dark:bg-blue-950/50">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-blue-950 dark:text-blue-100 truncate">
              Đã tạo sự kiện trên Google Calendar
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            <span>Thành công</span>
          </span>
        </div>

        <div className="p-4 space-y-2.5 text-xs">
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {action.summary}
          </div>

          {formattedRange && (
            <div className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-medium">{formattedRange}</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  {action.timeZone || VN_TIMEZONE}
                </span>
              </div>
            </div>
          )}

          {action.location && (
            <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>{action.location}</span>
            </div>
          )}

          {action.attendees && action.attendees.length > 0 && (
            <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
              <Users className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <div className="flex flex-wrap gap-1">
                {action.attendees.map((email) => (
                  <span
                    key={email}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                  >
                    {email}
                  </span>
                ))}
              </div>
            </div>
          )}

          {action.description && (
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-200/70 dark:border-slate-800/80 whitespace-pre-wrap">
              {action.description}
            </p>
          )}

          {action.externalUrl && (
            <div className="pt-1.5">
              <a
                href={action.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Mở sự kiện trên Google Calendar</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2) Gmail Draft Card
  if (action.kind === 'gmail_draft') {
    return (
      <div className="mt-3.5 rounded-2xl border border-rose-200/85 dark:border-rose-900/70 bg-gradient-to-br from-rose-50/75 via-white to-amber-50/40 dark:from-rose-950/35 dark:via-slate-900 dark:to-amber-950/15 overflow-hidden shadow-soft animate-fade-in">
        <div className="px-4 py-2.5 border-b border-rose-200/60 dark:border-rose-900/60 flex items-center justify-between gap-2 bg-rose-50/70 dark:bg-rose-950/45">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Mail className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-rose-950 dark:text-rose-100 truncate">
              Đã tạo bản nháp trong Gmail
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            <span>Đã lưu nháp</span>
          </span>
        </div>

        <div className="p-4 space-y-2.5 text-xs">
          <div className="space-y-1">
            <div className="flex items-start gap-2">
              <span className="text-slate-400 font-medium w-14 shrink-0">Tới:</span>
              {action.to && action.to.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {action.to.map((email) => (
                    <span
                      key={email}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                    >
                      {email}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-slate-500 dark:text-slate-400 italic">
                  Chưa điền người nhận (bạn có thể bổ sung trong Gmail)
                </span>
              )}
            </div>

            {action.cc && action.cc.length > 0 && (
              <div className="flex items-start gap-2">
                <span className="text-slate-400 font-medium w-14 shrink-0">Cc:</span>
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {action.cc.join(', ')}
                </span>
              </div>
            )}

            <div className="flex items-start gap-2">
              <span className="text-slate-400 font-medium w-14 shrink-0">Tiêu đề:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {action.subject}
              </span>
            </div>
          </div>

          {action.body && (
            <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap max-h-44 overflow-y-auto">
              {action.body}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-2">
            {action.externalUrl && (
              <a
                href={action.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Mở bản nháp trong Gmail</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {action.composeUrl && (
              <a
                href={action.composeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Mở form gửi thư</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3) Google Drive Search Results Card
  if (action.kind === 'drive_search') {
    const files = action.files || [];
    return (
      <div className="mt-3.5 rounded-2xl border border-amber-200/85 dark:border-amber-800/70 bg-gradient-to-br from-amber-50/75 via-white to-indigo-50/35 dark:from-amber-950/30 dark:via-slate-900 dark:to-indigo-950/20 overflow-hidden shadow-soft animate-fade-in">
        <div className="px-4 py-2.5 border-b border-amber-200/60 dark:border-amber-800/60 flex items-center justify-between gap-2 bg-amber-50/70 dark:bg-amber-950/45">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <FolderSearch className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-amber-950 dark:text-amber-100 truncate">
              Kết quả Google Drive
              {action.searchQuery ? ` — “${action.searchQuery}”` : ' (Tệp gần đây)'}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 shrink-0">
            {files.length} tệp
          </span>
        </div>

        <div className="p-3.5 space-y-2 text-xs">
          {files.length === 0 ? (
            <p className="text-slate-500 dark:text-slate-400 py-2 text-center">
              Không tìm thấy tài liệu nào khớp trên Google Drive của bạn.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/60 overflow-hidden">
              {files.map((file) => {
                const info = getDriveFileTypeInfo(file.mimeType);
                return (
                  <a
                    key={file.id}
                    href={file.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-indigo-50/50 dark:hover:bg-slate-900 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {info.icon}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {file.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10.5px] text-slate-400">
                          <span className={`px-1.5 py-0.5 rounded font-medium ${info.badgeClass}`}>
                            {info.label}
                          </span>
                          {file.modifiedTime && (
                            <span>Cập nhật: {formatVietnamShortDate(file.modifiedTime)}</span>
                          )}
                          {file.ownerName && <span>• {file.ownerName}</span>}
                        </div>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 shrink-0" />
                  </a>
                );
              })}
            </div>
          )}

          {action.externalUrl && (
            <div className="pt-1">
              <a
                href={action.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <FolderSearch className="w-3.5 h-3.5" />
                <span>Xem thêm trên Google Drive</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4) Google Docs Created Card
  if (action.kind === 'google_doc') {
    return (
      <div className="mt-3.5 rounded-2xl border border-sky-200/85 dark:border-sky-800/70 bg-gradient-to-br from-sky-50/80 via-white to-blue-50/40 dark:from-sky-950/35 dark:via-slate-900 dark:to-blue-950/20 overflow-hidden shadow-soft animate-fade-in">
        <div className="px-4 py-2.5 border-b border-sky-200/60 dark:border-sky-800/60 flex items-center justify-between gap-2 bg-sky-50/75 dark:bg-sky-950/45">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-sky-950 dark:text-sky-100 truncate">
              Đã tạo tài liệu Google Docs
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            <span>Đã tạo file</span>
          </span>
        </div>

        <div className="p-4 space-y-2.5 text-xs">
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {action.title}
          </div>

          {action.contentPreview && (
            <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap max-h-44 overflow-y-auto">
              {action.contentPreview}
            </div>
          )}

          {action.externalUrl && (
            <div className="pt-1">
              <a
                href={action.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Mở tài liệu trên Google Docs</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 5) Google Sheets Created Card
  if (action.kind === 'google_sheet') {
    const previewRows = (action.sheetRows || []).slice(0, 5);
    return (
      <div className="mt-3.5 rounded-2xl border border-emerald-200/85 dark:border-emerald-800/70 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/40 dark:from-emerald-950/35 dark:via-slate-900 dark:to-teal-950/20 overflow-hidden shadow-soft animate-fade-in">
        <div className="px-4 py-2.5 border-b border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-between gap-2 bg-emerald-50/75 dark:bg-emerald-950/45">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-emerald-950 dark:text-emerald-100 truncate">
              Đã tạo bảng tính Google Sheets
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
            <CheckCircle2 className="w-3 h-3" />
            <span>
              {action.rowCount || 0} dòng × {action.columnCount || 0} cột
            </span>
          </span>
        </div>

        <div className="p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {action.title}
            </span>
            {action.sheetName && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                Tab: {action.sheetName}
              </span>
            )}
          </div>

          {((action.sheetHeaders && action.sheetHeaders.length > 0) ||
            previewRows.length > 0) && (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950/70">
              <table className="w-full text-left border-collapse text-[11px]">
                {action.sheetHeaders && action.sheetHeaders.length > 0 && (
                  <thead className="bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200">
                    <tr>
                      {action.sheetHeaders.map((h, i) => (
                        <th
                          key={i}
                          className="px-2.5 py-1.5 font-semibold border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {previewRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-2.5 py-1.5 text-slate-700 dark:text-slate-300"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {action.externalUrl && (
            <div className="pt-1">
              <a
                href={action.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Mở bảng tính trên Google Sheets</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6) Google Task Created Card
  return (
    <div className="mt-3.5 rounded-2xl border border-violet-200/85 dark:border-violet-800/70 bg-gradient-to-br from-violet-50/80 via-white to-indigo-50/40 dark:from-violet-950/35 dark:via-slate-900 dark:to-indigo-950/20 overflow-hidden shadow-soft animate-fade-in">
      <div className="px-4 py-2.5 border-b border-violet-200/60 dark:border-violet-800/60 flex items-center justify-between gap-2 bg-violet-50/75 dark:bg-violet-950/45">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
            <CheckSquare className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-violet-950 dark:text-violet-100 truncate">
            Đã thêm việc cần làm vào Google Tasks
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
          <CheckCircle2 className="w-3 h-3" />
          <span>Đã lưu</span>
        </span>
      </div>

      <div className="p-4 space-y-2.5 text-xs">
        <div className="text-sm font-bold text-slate-900 dark:text-white">
          {action.title}
        </div>

        {action.due && (
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5 text-violet-500 shrink-0" />
            <span>Hạn hoàn thành: {formatVietnamShortDate(action.due)}</span>
          </div>
        )}

        {action.notes && (
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
            {action.notes}
          </p>
        )}

        {action.externalUrl && (
          <div className="pt-1">
            <a
              href={action.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Mở Google Tasks</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
