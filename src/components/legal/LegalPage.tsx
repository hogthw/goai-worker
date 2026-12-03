import React from 'react';
import { ArrowLeft, ExternalLink, Moon, ShieldCheck, FileText, Sun } from 'lucide-react';

interface LegalPageProps {
  page: 'privacy' | 'terms';
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (target: 'landing' | 'workspace' | 'privacy' | 'terms') => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  page,
  theme,
  onToggleTheme,
  onNavigate,
}) => {
  const isPrivacy = page === 'privacy';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200/85 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto h-full flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2.5 text-left focus:outline-none"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center font-display font-bold text-sm">
              G
            </div>
            <span className="font-display text-sm sm:text-base font-bold">GOAI WORKER</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isPrivacy
                  ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !isPrivacy
                  ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              aria-label="Chuyển Dark/Light Mode"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70">
            {isPrivacy ? <ShieldCheck className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
            <span>{isPrivacy ? 'Google OAuth Verified • VI / EN' : 'Platform & BYOK Policy • VI / EN'}</span>
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {isPrivacy
              ? 'Chính sách bảo mật & Privacy Policy'
              : 'Điều khoản dịch vụ & Terms of Service'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            GOAI WORKER (https://goai-worker.pages.dev) • Cập nhật lần cuối / Last updated: 2026
          </p>
        </div>

        {isPrivacy ? (
          <>
            {/* Privacy Policy — Vietnamese */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold border-b border-slate-200 dark:border-slate-800 pb-3">
                1. Chính sách bảo mật (Tiếng Việt)
              </h2>
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 leading-relaxed">
                <strong>Cam kết cốt lõi:</strong> GOAI WORKER chỉ truy cập dữ liệu Google Workspace (Gmail, Google Calendar, Google Drive, Google Docs, Google Sheets, Google Tasks) <strong>trực tiếp trên trình duyệt của người dùng (Client-Side)</strong> khi người dùng chủ động ra lệnh. Chúng tôi <strong>không lưu trữ mật khẩu</strong> và <strong>không bán hay chuyển giao dữ liệu người dùng cho bên thứ ba</strong>.
              </div>
              <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  1.1. Phạm vi truy cập Google Workspace
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong>Google Calendar:</strong> Tạo hoặc xem sự kiện lịch họp theo yêu cầu trong khung chat.</li>
                  <li><strong>Gmail:</strong> Soạn và lưu thư nháp (Draft) theo nội dung bạn chỉ định.</li>
                  <li><strong>Google Drive (chỉ đọc):</strong> Tìm kiếm và liệt kê tài liệu khi bạn chủ động yêu cầu.</li>
                  <li><strong>Google Docs, Google Sheets &amp; Tasks:</strong> Tạo tài liệu, bảng tính hoặc đầu việc theo đúng lệnh của bạn.</li>
                </ul>
                <h3 className="font-semibold text-slate-900 dark:text-white pt-2">
                  1.2. Bảo mật &amp; Quyền thu hồi truy cập
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>Đăng nhập diễn ra hoàn toàn trên trang OAuth chính thức của Google; GOAI WORKER không bao giờ thu thập hoặc lưu mật khẩu.</li>
                  <li>Access token Google Workspace chỉ lưu tạm trong bộ nhớ phiên trình duyệt (<code className="font-mono text-xs">sessionStorage</code>) và có thể ngắt kết nối ngay với 1 chạm.</li>
                  <li>Không bán dữ liệu, không dùng cho quảng cáo và không sử dụng dữ liệu Google Workspace để huấn luyện mô hình AI/ML.</li>
                  <li>
                    Bạn có thể thu hồi quyền bất cứ lúc nào tại{' '}
                    <a
                      href="https://myaccount.google.com/permissions"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400 underline"
                    >
                      myaccount.google.com/permissions
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    .
                  </li>
                </ul>
              </div>
            </section>

            {/* Privacy Policy — English */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold border-b border-slate-200 dark:border-slate-800 pb-3">
                2. Privacy Policy (English)
              </h2>
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 leading-relaxed">
                <strong>Core Commitment:</strong> GOAI WORKER accesses Google Workspace data (Gmail, Calendar, Drive, Docs, Sheets, Tasks) <strong>directly inside the user's browser (client-side)</strong> only when explicitly instructed by the user. We <strong>never store passwords</strong> and <strong>never sell user data to third parties</strong>.
              </div>
              <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-slate-900 dark:text-white">
                    Google API Services User Data Policy (Limited Use):
                  </strong>{' '}
                  GOAI WORKER&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{' '}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 dark:text-indigo-400 underline"
                  >
                    Google API Services User Data Policy
                  </a>
                  , including the Limited Use requirements. We do not use Google Workspace data to train generalized AI/ML models.
                </p>
                <p>
                  Contact for privacy or account deletion requests:{' '}
                  <a
                    href="mailto:hogthawne@gmail.com"
                    className="text-indigo-600 dark:text-indigo-400 underline"
                  >
                    hogthawne@gmail.com
                  </a>
                  .
                </p>
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Terms of Service — Vietnamese */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold border-b border-slate-200 dark:border-slate-800 pb-3">
                1. Điều khoản dịch vụ (Tiếng Việt)
              </h2>
              <div className="p-4 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/70 text-xs sm:text-sm text-violet-900 dark:text-violet-200 leading-relaxed">
                <strong>Cơ chế Tự quản lý API Key (BYOK):</strong> GOAI WORKER tặng gói dùng thử miễn phí ban đầu (5.000 tokens/ngày cho khách vãng lai, 200.000 tokens miễn phí khi tạo Workspace) và hỗ trợ gắn <strong>OpenRouter API Key riêng</strong> để sử dụng không giới hạn với 0% phí cộng thêm.
              </div>
              <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>Người dùng cam kết sử dụng nền tảng hợp pháp, không spam, không vượt rào hạn mức hệ thống hay xâm phạm quyền lợi bên thứ ba.</li>
                  <li>Với cơ chế <strong>BYOK</strong>, người dùng tự tạo, nạp tiền và bảo mật API Key tại <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 underline">openrouter.ai/keys</a> và tự thanh toán trực tiếp với OpenRouter theo giá gốc.</li>
                  <li>Người dùng chịu trách nhiệm rà soát nội dung AI tạo ra và các tác vụ thực thi trên Google Workspace trước khi áp dụng chính thức.</li>
                </ul>
              </div>
            </section>

            {/* Terms of Service — English */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold border-b border-slate-200 dark:border-slate-800 pb-3">
                2. Terms of Service (English)
              </h2>
              <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  By using <strong>GOAI WORKER</strong>, you agree to comply with applicable laws, respect platform quotas (5,000 daily guest tokens / 200,000 starter Workspace trial tokens), and review all AI responses and Google Workspace actions before relying on them.
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">BYOK (Bring Your Own Key):</strong>{' '}
                  Users and Workspace Admins may attach their own OpenRouter API Key for unlimited usage with 0% platform markup. You are solely responsible for managing, funding, and revoking your API Key on OpenRouter and paying OpenRouter directly for your usage.
                </p>
                <p>
                  Support contact:{' '}
                  <a
                    href="mailto:hogthawne@gmail.com"
                    className="text-indigo-600 dark:text-indigo-400 underline"
                  >
                    hogthawne@gmail.com
                  </a>
                  .
                </p>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800 py-6 px-4 sm:px-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>© 2026 GOAI WORKER. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <a href="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400 underline-offset-2 hover:underline">
              Chính sách bảo mật
            </a>
            <a href="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400 underline-offset-2 hover:underline">
              Điều khoản dịch vụ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
