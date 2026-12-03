import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Columns3,
  Cpu,
  Lock,
  Sparkles,
  Zap,
} from 'lucide-react';

interface InteractivePreviewProps {
  onLaunchWithPrompt: (prompt: string, splitMode?: boolean) => void;
}

interface PreviewScenario {
  id: string;
  label: string;
  prompt: string;
  outputs: {
    model: string;
    provider: string;
    dotColor: string;
    badge: string;
    tokens: string;
    cost: string;
    latency: string;
    highlight: string;
    body: string[];
    codeSnippet?: string;
  }[];
}

const SCENARIOS: PreviewScenario[] = [
  {
    id: 'strategy',
    label: 'Chiến lược tối ưu chi phí AI',
    prompt:
      'Công ty tôi có 60 nhân sự. Hãy đề xuất phương án triển khai AI nội bộ vừa bảo mật vừa tiết kiệm hơn gói $20/user.',
    outputs: [
      {
        model: 'GPT-4o',
        provider: 'OpenAI',
        dotColor: 'bg-emerald-500',
        badge: 'Cân bằng',
        tokens: '386 tokens',
        cost: '~$0.0024',
        latency: '1.2s',
        highlight: 'Tiết kiệm ~74% ngân sách/tháng',
        body: [
          'Chuyển sang mô hình BYOK qua API trực tiếp: 60 nhân sự thực tế tiêu thụ khoảng $180–$310/tháng thay vì $1,200 cố định.',
          'Phân tầng model theo phòng ban: CSKH & Marketing dùng GPT-4o mini, R&D dùng GPT-4o hoặc Claude 3.7.',
        ],
      },
      {
        model: 'Claude 3.7 Sonnet',
        provider: 'Anthropic',
        dotColor: 'bg-amber-500',
        badge: 'Chi tiết nhất',
        tokens: '442 tokens',
        cost: '~$0.0038',
        latency: '1.5s',
        highlight: 'Chuẩn Zero-Data Retention',
        body: [
          'Cấp API Key theo từng nhóm và đặt Hard Limit hàng tháng trên Console để chặn rủi ro vượt ngân sách.',
          'Bật lưu trữ cục bộ (LocalStorage) + tên miền nội bộ ai.company.vn để không rò rỉ dữ liệu khách hàng ra máy chủ trung gian.',
        ],
      },
      {
        model: 'Gemini 2.5 Pro',
        provider: 'Google',
        dotColor: 'bg-blue-500',
        badge: '1M Context',
        tokens: '410 tokens',
        cost: '~$0.0016',
        latency: '0.9s',
        highlight: 'Tối ưu xử lý tài liệu lớn',
        body: [
          'Tận dụng cửa sổ ngữ cảnh 1M tokens để phân tích trực tiếp báo cáo tài chính, hợp đồng PDF/CSV mà không cần hạ tầng RAG phức tạp.',
          'Chi phí trên mỗi triệu token thấp giúp toàn đội nhóm sử dụng thoải mái mỗi ngày.',
        ],
      },
    ],
  },
  {
    id: 'sql',
    label: 'Tối ưu truy vấn SQL',
    prompt:
      'Viết câu truy vấn PostgreSQL tính doanh thu MRR theo tháng trên bảng subscriptions có 50 triệu dòng và gợi ý Index.',
    outputs: [
      {
        model: 'GPT-4o',
        provider: 'OpenAI',
        dotColor: 'bg-emerald-500',
        badge: 'Ngắn gọn',
        tokens: '312 tokens',
        cost: '~$0.0019',
        latency: '1.1s',
        highlight: 'Partial Index + date_trunc',
        body: [
          'Sử dụng Partial Index chỉ lọc trạng thái active để giảm 68% kích thước index trên đĩa.',
        ],
        codeSnippet: `CREATE INDEX CONCURRENTLY idx_sub_active_month
ON subscriptions (created_at)
WHERE status = 'active';`,
      },
      {
        model: 'Claude 3.7 Sonnet',
        provider: 'Anthropic',
        dotColor: 'bg-amber-500',
        badge: 'Production-Ready',
        tokens: '428 tokens',
        cost: '~$0.0034',
        latency: '1.4s',
        highlight: 'Covering Index (Index-Only Scan)',
        body: [
          'Dùng INCLUDE (amount_cents) giúp PostgreSQL thực hiện Index-Only Scan không cần chạm heap table.',
        ],
        codeSnippet: `CREATE INDEX idx_sub_mrr_cover
ON subscriptions (billing_month)
INCLUDE (amount_cents)
WHERE status = 'active';`,
      },
      {
        model: 'Gemini 2.5 Flash',
        provider: 'Google',
        dotColor: 'bg-blue-500',
        badge: 'Siêu tốc & Rẻ',
        tokens: '295 tokens',
        cost: '~$0.0002',
        latency: '0.6s',
        highlight: 'Materialized View theo quý',
        body: [
          'Kết hợp Partitioning theo tháng và Materialized View refresh định kỳ cho dashboard điều hành.',
        ],
        codeSnippet: `SELECT date_trunc('month', created_at) AS m,
       SUM(amount_cents)/100.0 AS mrr
FROM subscriptions
WHERE status = 'active' GROUP BY 1;`,
      },
    ],
  },
  {
    id: 'marketing',
    label: 'Thông điệp B2B SaaS',
    prompt:
      'Viết đoạn giới thiệu ngắn cho tính năng Custom Domain & White-label nhắm tới CTO và IT Manager.',
    outputs: [
      {
        model: 'GPT-4o',
        provider: 'OpenAI',
        dotColor: 'bg-emerald-500',
        badge: 'Sắc bén',
        tokens: '264 tokens',
        cost: '~$0.0015',
        latency: '1.0s',
        highlight: 'Tập trung nhận diện & tin cậy',
        body: [
          'Biến công cụ AI thành hạ tầng làm việc chung cho toàn bộ tổ chức với GOAI WORKER trong chưa đầy 60 giây.',
          'Đồng bộ logo, màu thương hiệu và quản trị tập trung mà không cần duy trì đội ngũ hạ tầng riêng.',
        ],
      },
      {
        model: 'Claude 3.7 Sonnet',
        provider: 'Anthropic',
        dotColor: 'bg-amber-500',
        badge: 'Tự nhiên',
        tokens: '290 tokens',
        cost: '~$0.0022',
        latency: '1.3s',
        highlight: 'Giọng văn Enterprise tinh tế',
        body: [
          'Nhân sự làm việc trên chính tên miền nội bộ quen thuộc — loại bỏ Shadow AI và tăng tỷ lệ chấp nhận công nghệ gấp 3 lần.',
          'Triển khai 1-click với chứng chỉ SSL tự động và kiến trúc không lưu trữ dữ liệu phía máy chủ.',
        ],
      },
      {
        model: 'Gemini 2.5 Pro',
        provider: 'Google',
        dotColor: 'bg-blue-500',
        badge: 'Hướng hành động',
        tokens: '278 tokens',
        cost: '~$0.0011',
        latency: '0.8s',
        highlight: 'Nhấn mạnh tốc độ triển khai',
        body: [
          'Khởi tạo Workspace cho đội nhóm, cấp mã mời và phân bổ hạn mức token chỉ với 1 cú nhấp chuột.',
          'Sẵn sàng cho toàn bộ tổ chức ngay hôm nay — chi phí $0 phí nền tảng trung gian.',
        ],
      },
    ],
  },
];

export const InteractivePreview: React.FC<InteractivePreviewProps> = ({
  onLaunchWithPrompt,
}) => {
  const [activeId, setActiveId] = useState<string>(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((s) => s.id === activeId) ?? SCENARIOS[0];

  return (
    <div id="how-it-works" className="relative mt-14 sm:mt-16 scroll-mt-24">
      {/* Soft Glow Behind Frame */}
      <div
        className="pointer-events-none absolute -inset-x-6 -top-8 -bottom-6 rounded-3xl bg-gradient-to-b from-indigo-500/10 via-blue-500/5 to-transparent blur-2xl dark:from-indigo-500/15 dark:via-violet-500/10"
        aria-hidden="true"
      />

      {/* Browser / App Mockup Frame */}
      <div className="relative rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-elevated overflow-hidden">
        {/* Top Window Chrome */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <Lock className="w-3 h-3 text-emerald-500" />
              <span>ai.enterprise-team.vn/workspace</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium border border-indigo-200/70 dark:border-indigo-800/70">
              <Columns3 className="w-3.5 h-3.5" />
              Multi-Model Parallel
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium border border-emerald-200/70 dark:border-emerald-800/70">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              BYOK Direct API
            </span>
          </div>
        </div>

        {/* Interactive Prompt Switcher Bar */}
        <div className="px-4 sm:px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>Chọn kịch bản mẫu để xem đối chiếu đa mô hình trực tiếp:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SCENARIOS.map((item) => {
                const isActive = item.id === scenario.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* User Prompt Pill */}
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800">
            <div className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
              You
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed flex-1 text-left">
              {scenario.prompt}
            </p>
          </div>
        </div>

        {/* 3 Parallel Model Output Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
          {scenario.outputs.map((item) => (
            <div
              key={`${scenario.id}-${item.model}`}
              className="p-5 flex flex-col justify-between text-left animate-fade-in"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${item.dotColor}`} />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.model}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {item.provider}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    {item.badge}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50/90 dark:bg-indigo-950/60 px-2.5 py-1 rounded-md mb-3">
                  <Check className="w-3.5 h-3.5" />
                  <span>{item.highlight}</span>
                </div>

                <div className="space-y-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.body.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>

                {item.codeSnippet && (
                  <pre className="mt-3 p-3 rounded-lg bg-slate-950 text-slate-200 font-mono text-[11.5px] leading-relaxed overflow-x-auto border border-slate-800">
                    <code>{item.codeSnippet}</code>
                  </pre>
                )}
              </div>

              {/* Telemetry Footer */}
              <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between text-[11.5px] font-mono text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="w-3 h-3 text-slate-400" />
                  {item.tokens}
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  {item.cost}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-500" />
                  {item.latency}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Interactive CTA Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tổng chi phí ước tính cho cả 3 mô hình chỉ{' '}
            <span className="font-semibold font-mono text-slate-800 dark:text-slate-200">
              ~${scenario.outputs
                .reduce((sum, o) => sum + parseFloat(o.cost.replace(/[^0-9.]/g, '') || '0'), 0)
                .toFixed(4)}
            </span>{' '}
            — không phí trung gian, dữ liệu không lưu trên server thứ ba.
          </p>
          <button
            type="button"
            onClick={() => onLaunchWithPrompt(scenario.prompt, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-sm shrink-0"
          >
            <span>Chạy thử kịch bản này trong Workspace</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
