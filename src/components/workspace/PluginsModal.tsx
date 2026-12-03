import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  FolderSearch,
  Loader2,
  LogOut,
  Mail,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { GoogleWorkspaceSession } from '../../types';
import {
  GOOGLE_CLIENT_ID,
  isGoogleWorkspaceConnected,
} from '../../services/googleWorkspace';

interface PluginsModalProps {
  isOpen: boolean;
  onClose: () => void;
  googleSession: GoogleWorkspaceSession | null;
  onConnectGoogle: (forceConsent?: boolean) => Promise<void>;
  onDisconnectGoogle: () => void;
  onToggleGoogleEnabled: (enabled: boolean) => void;
  onTryExamplePrompt?: (prompt: string) => void;
}

const SCOPE_CARDS = [
  {
    name: 'Google Calendar',
    scope: '.../auth/calendar.events',
    desc: 'Tạo/xem lịch họp theo giờ Việt Nam (Asia/Ho_Chi_Minh).',
    icon: Calendar,
    iconBox: 'bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400',
  },
  {
    name: 'Gmail',
    scope: '.../auth/gmail.compose',
    desc: 'Soạn bản nháp tiếng Việt UTF-8 hoặc mở form gửi thư.',
    icon: Mail,
    iconBox: 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400',
  },
  {
    name: 'Google Drive',
    scope: '.../auth/drive.readonly',
    desc: 'Tìm kiếm & đọc danh sách file kèm link mở trực tiếp.',
    icon: FolderSearch,
    iconBox: 'bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400',
  },
  {
    name: 'Google Docs',
    scope: '.../auth/documents',
    desc: 'Tạo tài liệu mới và ghi nội dung AI tổng hợp.',
    icon: FileText,
    iconBox: 'bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400',
  },
  {
    name: 'Google Sheets',
    scope: '.../auth/spreadsheets',
    desc: 'Tạo bảng tính và ghi hàng/cột dữ liệu tự động.',
    icon: FileSpreadsheet,
    iconBox: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400',
  },
  {
    name: 'Google Tasks',
    scope: '.../auth/tasks',
    desc: 'Tạo danh sách việc cần làm kèm hạn hoàn thành.',
    icon: CheckSquare,
    iconBox: 'bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400',
  },
] as const;

const EXAMPLE_PROMPTS = [
  {
    label: 'Đặt lịch họp Calendar',
    prompt: 'Đặt lịch họp với team lúc 10h sáng mai để rà soát tiến độ dự án.',
  },
  {
    label: 'Soạn bản nháp Gmail',
    prompt:
      'Soạn email gửi team@company.com với tiêu đề Cập nhật kế hoạch tuần mới và tóm tắt 3 mục tiêu trọng tâm.',
  },
  {
    label: 'Tìm tài liệu trên Drive',
    prompt: 'Tìm tài liệu báo cáo trên Google Drive giúp mình.',
  },
  {
    label: 'Tạo Google Docs',
    prompt: 'Tạo tài liệu Google Docs về kế hoạch ra mắt sản phẩm AI quý tới.',
  },
  {
    label: 'Tạo bảng tính Google Sheets',
    prompt: 'Tạo Google Sheets bảng theo dõi ngân sách và đầu việc triển khai dự án.',
  },
  {
    label: 'Thêm việc Google Tasks',
    prompt: 'Tạo việc cần làm Google Tasks: gửi báo cáo tổng kết tuần trước 17h ngày mai.',
  },
];

export const PluginsModal: React.FC<PluginsModalProps> = ({
  isOpen,
  onClose,
  googleSession,
  onConnectGoogle,
  onDisconnectGoogle,
  onToggleGoogleEnabled,
  onTryExamplePrompt,
}) => {
  const [connecting, setConnecting] = useState(false);

  if (!isOpen) return null;

  const connected = isGoogleWorkspaceConnected(googleSession);
  const enabled = Boolean(connected && googleSession?.enabled);
  const minutesLeft =
    connected && googleSession
      ? Math.max(1, Math.round((googleSession.expiresAt - Date.now()) / 60_000))
      : 0;

  const handleConnect = async (forceConsent = false) => {
    setConnecting(true);
    try {
      await onConnectGoogle(forceConsent);
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-elevated overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/80 border border-blue-200/80 dark:border-blue-800/70 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Plug className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Công cụ & Plugins — Google Workspace All-in-One
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kết nối 1 chạm qua Google Identity Services (GIS) chạy trực tiếp trên trình duyệt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Privacy Notice */}
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-emerald-900 dark:text-emerald-200">
              <p className="font-semibold">
                Xác thực Client-side 100% — Không lưu token trên máy chủ trung gian
              </p>
              <p className="text-emerald-700/90 dark:text-emerald-300/80 mt-0.5">
                Cấp đồng thời trọn bộ 6 quyền (Calendar, Gmail, Drive, Docs, Sheets, Tasks) trong 1 lần đăng nhập. Access token chỉ lưu trong bộ nhớ phiên (<code className="font-mono text-[11px]">sessionStorage</code>).
              </p>
            </div>
          </div>

          {/* Google Workspace Full Plugin Card */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 overflow-hidden">
            <div className="p-5 space-y-4">
              {/* Top Row: Identity & Status */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft flex items-center justify-center shrink-0">
                    <div className="grid grid-cols-2 gap-0.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <Mail className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                      <FileText className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Google Workspace All-in-One (Full)
                      </h3>
                      {connected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Đã kết nối (6 quyền)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Chưa kết nối
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Ra lệnh tiếng Việt tự nhiên trong khung chat để đặt lịch Calendar, soạn Gmail, tìm file Drive, tạo Google Docs/Sheets và thêm Google Tasks.
                    </p>
                  </div>
                </div>

                {/* Enable/Disable Toggle when connected */}
                {connected && (
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {enabled ? 'Đang bật' : 'Tạm tắt'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => onToggleGoogleEnabled(!enabled)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        enabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>

              {/* 6 Scopes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SCOPE_CARDS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.scope}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5"
                    >
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${item.iconBox}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {item.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {item.scope}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 1-Click Connect / Connected Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {!connected ? (
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => handleConnect(false)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 shadow-sm transition-all"
                  >
                    {connecting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plug className="w-4 h-4" />
                    )}
                    <span>
                      {connecting
                        ? 'Đang mở popup đăng nhập Google...'
                        : 'Kết nối Google Workspace (Full)'}
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Phiên OAuth Full đang hoạt động{' '}
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        (~{minutesLeft} phút còn lại)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={connecting}
                        onClick={() => handleConnect(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                      >
                        {connecting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>Cấp lại đủ 6 quyền</span>
                      </button>
                      <button
                        type="button"
                        onClick={onDisconnectGoogle}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Ngắt kết nối</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Client ID footer */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[10.5px] font-mono text-slate-400 dark:text-slate-500">
                <span className="truncate" title={GOOGLE_CLIENT_ID}>
                  Client ID: {GOOGLE_CLIENT_ID}
                </span>
              </div>
            </div>

            {/* Quick Example Prompts */}
            <div className="px-5 py-3.5 bg-white dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span>Thử ngay câu lệnh tiếng Việt khi đã kết nối:</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXAMPLE_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={!enabled || !onTryExamplePrompt}
                    onClick={() => {
                      if (onTryExamplePrompt) {
                        onTryExamplePrompt(item.prompt);
                        onClose();
                      }
                    }}
                    className="p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 text-left hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 disabled:opacity-55 disabled:cursor-not-allowed transition-colors"
                  >
                    <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      “{item.prompt}”
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
