import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Columns2,
  Globe,
  KeyRound,
  Lock,
  Menu,
  Moon,
  Play,
  ServerOff,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { InteractivePreview } from './InteractivePreview';
import { DomainConfig } from '../../types';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onEnterWorkspace: (options?: {
    initialPrompt?: string;
    openApiModal?: boolean;
  }) => void;
  domainConfig: DomainConfig;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onEnterWorkspace,
  domainConfig,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [companySlug, setCompanySlug] = useState('goai-team');

  const cleanSlug =
    companySlug
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'yourcompany';

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* ================================================================= */}
      {/* STICKY ENTERPRISE HEADER                                          */}
      {/* ================================================================= */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#" className="focus:outline-none">
            <BrandLogo
              name={domainConfig.workspaceName || 'GOAI WORKER'}
              accentTheme={domainConfig.accentTheme}
              showTag
            />
          </a>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Tính năng
            </a>
            <a href="#security" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Bảo mật BYOK
            </a>
            <a href="#domain" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Tên miền riêng
            </a>
            <a href="#pricing" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Bảng giá
            </a>
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              aria-label="Chuyển đổi giao diện Sáng / Tối"
              title={theme === 'dark' ? 'Chuyển sang Light Mode' : 'Chuyển sang Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onEnterWorkspace()}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-glow transition-all active:scale-[0.98]"
            >
              <span>Mở Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Mở menu điều hướng"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2 animate-fade-in">
            {[
              { label: 'Tính năng', href: '#features' },
              { label: 'Bảo mật BYOK', href: '#security' },
              { label: 'Tên miền riêng', href: '#domain' },
              { label: 'Bảng giá', href: '#pricing' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onEnterWorkspace();
              }}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700"
            >
              <span>Mở Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </header>

      {/* ================================================================= */}
      {/* HERO SECTION + INTERACTIVE MULTI-MODEL PREVIEW                    */}
      {/* ================================================================= */}
      <section className="relative overflow-hidden pt-16 sm:pt-20 pb-20 sm:pb-28">
        {/* Subtle Enterprise Background */}
        <div
          className="pointer-events-none absolute inset-0 bg-grid-pattern [mask-image:radial-gradient(ellipse_75%_55%_at_50%_0%,#000_55%,transparent_100%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[760px] h-[360px] rounded-full bg-gradient-to-tr from-indigo-500/12 via-blue-500/10 to-violet-500/12 blur-3xl dark:from-indigo-500/20 dark:via-blue-500/15 dark:to-violet-500/20"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Eyebrow Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 shadow-soft text-xs font-medium text-slate-700 dark:text-slate-300 mb-7">
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-2.5 h-2.5" />
            </span>
            <span>All-in-One AI Workspace • 100% BYOK • Zero-Data Retention</span>
          </div>

          {/* Main Display Headline */}
          <h1 className="max-w-4xl mx-auto font-display text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.14]">
            Không gian làm việc AI toàn diện cho Doanh nghiệp.{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 dark:from-indigo-400 dark:via-blue-400 dark:to-violet-400 bg-clip-text text-transparent">
              Tự chủ API Key – Tối ưu chi phí.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl mx-auto mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
            Kết nối <strong className="font-semibold text-slate-800 dark:text-slate-200">OpenAI, Claude, Gemini, DeepSeek</strong> vào một giao diện duy nhất. So sánh đa mô hình, tùy chỉnh tên miền riêng và bảo mật dữ liệu tuyệt đối.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => onEnterWorkspace()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-[15px] font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-glow transition-all active:scale-[0.98]"
            >
              <span>Trải nghiệm ngay</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#how-it-works"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-[15px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 shadow-soft transition-colors"
            >
              <Play className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Xem cách hoạt động</span>
            </a>
          </div>

          {/* Supported Providers Bar */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="uppercase tracking-wider text-[11px] text-slate-400 dark:text-slate-500">
              Kết nối trực tiếp:
            </span>
            {[
              { name: 'OpenAI GPT-4o', color: 'bg-emerald-500' },
              { name: 'Anthropic Claude 3.7', color: 'bg-amber-500' },
              { name: 'Google Gemini 2.5', color: 'bg-blue-500' },
              { name: 'DeepSeek R1 / V3', color: 'bg-violet-500' },
              { name: 'OpenRouter & Local LLM', color: 'bg-slate-500' },
            ].map((p) => (
              <span key={p.name} className="inline-flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${p.color}`} />
                <span>{p.name}</span>
              </span>
            ))}
          </div>

          {/* Interactive Multi-Model Preview */}
          <InteractivePreview
            onLaunchWithPrompt={(prompt) =>
              onEnterWorkspace({ initialPrompt: prompt })
            }
          />
        </div>
      </section>

      {/* ================================================================= */}
      {/* CORE FEATURES — BENTO GRID (4 CARDS)                              */}
      {/* ================================================================= */}
      <section
        id="features"
        className="py-20 sm:py-24 bg-slate-50/70 dark:bg-slate-900/30 border-y border-slate-200/70 dark:border-slate-800/70 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2.5">
              Tính năng cốt lõi
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Thiết kế cho hiệu suất & quyền tự chủ của doanh nghiệp hiện đại
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400 text-base">
              Loại bỏ giới hạn của từng nền tảng AI rời rạc. Mọi công cụ bạn cần trong một workspace tinh gọn, minh bạch và sẵn sàng mở rộng.
            </p>
          </div>

          {/* 4-Card Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Card 1: Multi-Model Parallel (Span 7) */}
            <div className="md:col-span-7 group rounded-2xl p-6 sm:p-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft hover:shadow-elevated transition-all flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/70 dark:border-indigo-800/70 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-5">
                  <Columns2 className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Multi-Model Parallel (Chat song song)
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                  Hỏi 1 câu, nhận câu trả lời cùng lúc từ <strong className="text-slate-800 dark:text-slate-200">GPT-4o, Claude 3.7 và Gemini</strong> để đối chiếu chất lượng, tốc độ và độ chính xác ngay trên cùng một màn hình.
                </p>
              </div>

              {/* Visual Mini UI */}
              <div className="mt-6 grid grid-cols-3 gap-2.5">
                {[
                  { name: 'GPT-4o', color: 'bg-emerald-500', w1: 'w-5/6', w2: 'w-2/3', speed: '1.1s' },
                  { name: 'Claude 3.7', color: 'bg-amber-500', w1: 'w-full', w2: 'w-4/5', speed: '1.3s' },
                  { name: 'Gemini 2.5', color: 'bg-blue-500', w1: 'w-4/5', w2: 'w-3/4', speed: '0.8s' },
                ].map((m) => (
                  <div
                    key={m.name}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        <span className={`w-2 h-2 rounded-full ${m.color}`} />
                        {m.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{m.speed}</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className={`h-2 rounded-full bg-slate-200 dark:bg-slate-800 ${m.w1}`} />
                      <div className={`h-2 rounded-full bg-slate-200/80 dark:bg-slate-800/80 ${m.w2}`} />
                      <div className="h-2 rounded-full bg-indigo-100 dark:bg-indigo-950 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 2: 100% BYOK & Zero-Data Retention (Span 5) */}
            <div className="md:col-span-5 group rounded-2xl p-6 sm:p-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft hover:shadow-elevated transition-all flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-5">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  100% BYOK & Zero-Data Retention
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  API Key chỉ lưu cục bộ trên trình duyệt (<code className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">LocalStorage</code>), gọi trực tiếp đến máy chủ AI, không qua trung gian, không đội chi phí.
                </p>
              </div>

              {/* Direct Data Flow Mini Diagram */}
              <div className="mt-6 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium text-slate-800 dark:text-slate-200 text-center">
                    Trình duyệt
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                      Local Key
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col items-center">
                    <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 mb-1">
                      Direct TLS 1.3
                    </span>
                    <div className="w-full h-0.5 bg-gradient-to-r from-emerald-500 via-indigo-500 to-blue-500 rounded-full" />
                    <span className="text-[10px] text-rose-500 line-through mt-1">
                      Proxy Server
                    </span>
                  </div>
                  <div className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium text-slate-800 dark:text-slate-200 text-center">
                    AI Providers
                    <div className="text-[10px] text-slate-400 font-mono">0% Markup</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Custom Domain & White-label (Span 5) */}
            <div className="md:col-span-5 group rounded-2xl p-6 sm:p-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft hover:shadow-elevated transition-all flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800/70 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-5">
                  <Globe className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Custom Domain & White-label
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Mỗi khách hàng tự tạo subdomain miễn phí hoặc gắn tên miền riêng của công ty chỉ với 1 cú nhấp chuột, đồng bộ hoàn toàn nhận diện thương hiệu.
                </p>
              </div>

              <div className="mt-6 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200 truncate">
                    <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    workspace.goaiworker.vn
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-sans font-semibold rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 shrink-0">
                    SSL Active
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-1">
                  <span>Không gian riêng theo từng đội nhóm</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-medium">1-Click Setup</span>
                </div>
              </div>
            </div>

            {/* Card 4: Smart Cost Control (Span 7) */}
            <div className="md:col-span-7 group rounded-2xl p-6 sm:p-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft hover:shadow-elevated transition-all flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/70 border border-violet-200/70 dark:border-violet-800/70 flex items-center justify-center text-violet-600 dark:text-violet-400 mb-5">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Kiểm soát chi phí thông minh
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                  Tự động tính toán số token đầu vào/đầu ra và ước tính chi phí ($) theo thời gian thực cho từng tin nhắn, giúp bạn quản trị ngân sách AI minh bạch tới từng xu.
                </p>
              </div>

              {/* Mini Cost Telemetry Widget */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Tin nhắn vừa gửi</div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                    420 <span className="text-xs font-normal text-slate-500">tokens</span>
                  </div>
                  <div className="mt-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                    ~$0.0021 • 1.2s
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Chi phí tháng (50 nhân sự)</div>
                  <div className="mt-1 font-mono text-lg font-bold text-indigo-600 dark:text-indigo-400">
                    $148.50
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Thay vì $1,000+ / seat
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Tiết kiệm trung bình</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    -78%
                  </div>
                  <div className="mt-1 w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full w-4/5 bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* TRUST & SECURITY SECTION (BYOK ARCHITECTURE)                      */}
      {/* ================================================================= */}
      <section id="security" className="py-20 sm:py-24 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/30 p-7 sm:p-12 shadow-soft">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mb-5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Kiến trúc Bảo mật Zero-Knowledge</span>
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  Dữ liệu doanh nghiệp ở lại đúng nơi thuộc về nó — trên thiết bị của bạn.
                </h2>
                <p className="mt-4 text-slate-600 dark:text-slate-400 leading-relaxed">
                  GOAI WORKER hoạt động hoàn toàn ở tầng trình duyệt (Client-Side Architecture). Chúng tôi không bao giờ nhìn thấy, ghi log hay lưu trữ API Key cũng như lịch sử hội thoại của bạn trên bất kỳ máy chủ bên thứ ba nào.
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace({ openApiModal: true })}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>Cấu hình API Key cục bộ</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    icon: Lock,
                    title: 'Lưu trữ cục bộ (LocalStorage)',
                    desc: 'API Key & lịch sử chat chỉ nằm trong bộ nhớ trình duyệt của bạn, xóa sạch chỉ với 1 click.',
                  },
                  {
                    icon: ServerOff,
                    title: 'Không máy chủ trung gian',
                    desc: 'Trình duyệt gọi thẳng HTTPS tới OpenAI, Anthropic, Google hoặc LLM nội bộ của công ty.',
                  },
                  {
                    icon: Shield,
                    title: 'Không huấn luyện AI từ dữ liệu',
                    desc: 'Tận hưởng cam kết Zero-Training mặc định trên API thương mại của các hãng AI lớn.',
                  },
                  {
                    icon: CheckCircle2,
                    title: 'Kiểm chứng minh bạch',
                    desc: 'Mở Chrome DevTools Network để kiểm tra trực tiếp mọi request đều đi thẳng tới hãng AI.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800"
                    >
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* CUSTOM DOMAIN & WHITE-LABEL INTERACTIVE PREVIEW                   */}
      {/* ================================================================= */}
      <section
        id="domain"
        className="py-20 sm:py-24 bg-slate-50/70 dark:bg-slate-900/30 border-y border-slate-200/70 dark:border-slate-800/70 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2.5">
                Custom Domain & White-label
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Workspace mang tên miền & thương hiệu riêng của công ty bạn
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Khởi tạo ngay subdomain miễn phí hoặc trỏ bản ghi CNAME cho tên miền doanh nghiệp. Toàn bộ logo, tiêu đề và bảng màu đều có thể cá nhân hóa trực tiếp trong Workspace.
              </p>

              <div className="mt-6 space-y-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Thử nhập tên doanh nghiệp của bạn:
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={companySlug}
                      onChange={(e) => setCompanySlug(e.target.value)}
                      placeholder="vd: techcorp"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace()}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shrink-0"
                  >
                    Mở GOAI WORKER
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-elevated overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  </div>
                  <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300">
                    <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate">GOAI WORKER / {cleanSlug}</span>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <BrandLogo
                      name={`${cleanSlug.toUpperCase()} AI Portal`}
                      accentTheme={domainConfig.accentTheme}
                    />
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70">
                      <Check className="w-3.5 h-3.5" />
                      Custom SSL Ready
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-slate-400 mb-1">Mã không gian làm việc</div>
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {cleanSlug}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-slate-400 mb-1">Tên miền riêng (CNAME)</div>
                      <div className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        ai.{cleanSlug}.vn
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* TRANSPARENT BYOK PRICING                                          */}
      {/* ================================================================= */}
      <section id="pricing" className="py-20 sm:py-24 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2.5">
              Bảng giá minh bạch
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Trả đúng giá gốc cho hãng AI. 0% phí cộng thêm.
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              Bắt đầu dùng thử miễn phí ngay trên trình duyệt hoặc kết nối OpenRouter API Key riêng của doanh nghiệp bạn.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'BYOK Personal',
                price: '$0',
                period: '/mãi mãi',
                desc: 'Đầy đủ tính năng cho cá nhân và kỹ sư muốn làm chủ API Key.',
                highlight: false,
                features: [
                  'Kết nối không giới hạn OpenAI, Claude, Gemini, DeepSeek',
                  'So sánh song song 2 Models (Split View)',
                  '5 Trợ lý AI chuyên biệt & đính kèm file',
                  'Thống kê Token & chi phí ($) thời gian thực',
                  '100% lưu cục bộ trên trình duyệt',
                ],
                cta: 'Bắt đầu miễn phí',
              },
              {
                name: 'Team White-label',
                price: '$19',
                period: '/workspace/tháng',
                desc: 'Dành cho đội nhóm 5–100 nhân sự cần tên miền riêng & đồng bộ thương hiệu.',
                highlight: true,
                features: [
                  'Tất cả tính năng gói BYOK Personal',
                  'Tên miền riêng (ai.company.vn) + SSL tự động',
                  'Tùy biến Logo, tên Workspace & màu thương hiệu',
                  'Thư viện Prompt & AI Agent dùng chung cho cả team',
                  'Không giới hạn số lượng nhân sự (0đ/seat)',
                ],
                cta: 'Trải nghiệm Workspace',
              },
              {
                name: 'Enterprise Self-Hosted',
                price: 'Tùy chỉnh',
                period: '',
                desc: 'Triển khai trên VPC riêng, tích hợp SSO/SAML và Local LLM nội bộ.',
                highlight: false,
                features: [
                  'Triển khai Docker / Kubernetes trên hạ tầng nội bộ',
                  'Kết nối Ollama, vLLM, Azure OpenAI & AWS Bedrock',
                  'Đăng nhập SSO (Okta, Google Workspace, Azure AD)',
                  'Audit Log & hạn mức chi phí theo phòng ban',
                  'Hỗ trợ SLA 99.9% & kỹ sư chuyên trách',
                ],
                cta: 'Dùng thử giao diện ngay',
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl p-7 flex flex-col justify-between transition-all ${
                  plan.highlight
                    ? 'bg-white dark:bg-slate-900 border-2 border-indigo-600 dark:border-indigo-500 shadow-elevated'
                    : 'bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-soft'
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-6 px-3 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-600 text-white">
                    Phổ biến nhất cho Doanh nghiệp
                  </span>
                )}
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {plan.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {plan.desc}
                  </p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                      {plan.price}
                    </span>
                    {plan.period && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {plan.period}
                      </span>
                    )}
                  </div>

                  <ul className="mt-6 space-y-3">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                        <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onEnterWorkspace()}
                  className={`mt-8 w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all ${
                    plan.highlight
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ENTERPRISE FOOTER                                                 */}
      {/* ================================================================= */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col items-center sm:items-start gap-2">
            <BrandLogo
              name={domainConfig.workspaceName || 'GOAI WORKER'}
              accentTheme={domainConfig.accentTheme}
              size="sm"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All-in-One BYOK AI Workspace — Tự chủ API Key, Bảo mật Zero-Data Retention.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <a
                href="/privacy"
                className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline underline-offset-2 transition-colors"
              >
                Chính sách bảo mật
              </a>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <a
                href="/terms"
                className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline underline-offset-2 transition-colors"
              >
                Điều khoản dịch vụ
              </a>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
            >
              <span>Mở Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
