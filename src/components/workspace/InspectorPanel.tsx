import React, { useMemo } from 'react';
import {
  BarChart3,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { AuthSession, Conversation } from '../../types';
import { getAgentById } from '../../data/agents';
import { formatUsd } from '../../data/models';

interface InspectorPanelProps {
  conversation: Conversation;
  allConversations: Conversation[];
  authSession: AuthSession | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateConversation: (patch: Partial<Conversation>) => void;
  onOpenKeyModal: () => void;
  onClearAllData: () => void;
  onExportMarkdown: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  conversation,
  allConversations,
  authSession,
  isOpen,
  onClose,
  onUpdateConversation,
  onOpenKeyModal,
  onClearAllData,
  onExportMarkdown,
}) => {
  const defaultAgent = getAgentById('general');

  const stats = useMemo(() => {
    let sessionTokens = 0;
    let sessionCost = 0;
    const byModel: Record<string, { name: string; tokens: number; cost: number }> = {};

    for (const turn of conversation.turns) {
      for (const resp of turn.responses) {
        if (resp.metrics) {
          sessionTokens += resp.metrics.totalTokens;
          sessionCost += resp.metrics.costUsd;
          if (!byModel[resp.modelId]) {
            byModel[resp.modelId] = { name: resp.modelName, tokens: 0, cost: 0 };
          }
          byModel[resp.modelId].tokens += resp.metrics.totalTokens;
          byModel[resp.modelId].cost += resp.metrics.costUsd;
        }
      }
    }

    let workspaceCost = 0;
    for (const conv of allConversations) {
      for (const turn of conv.turns) {
        for (const resp of turn.responses) {
          if (resp.metrics) {
            workspaceCost += resp.metrics.costUsd;
          }
        }
      }
    }

    return {
      sessionTokens,
      sessionCost,
      workspaceCost,
      modelBreakdown: Object.values(byModel).sort((a, b) => b.tokens - a.tokens),
    };
  }, [conversation, allConversations]);

  if (!isOpen) return null;

  const hasCustomKey = Boolean(authSession?.workspace?.has_custom_openrouter_key);

  return (
    <aside className="hidden xl:flex flex-col h-full w-[300px] bg-slate-50/75 dark:bg-slate-950 border-l border-slate-200/85 dark:border-slate-800/90 shrink-0">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Chi phí & Tham số</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
          aria-label="Ẩn bảng thông số"
          title="Ẩn bảng thông số"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* 1. Token & Cost Analytics */}
        <section className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Thống kê phiên chat
            </span>
            <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300">
              OpenRouter
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-100 dark:border-slate-800">
              <div className="text-[10.5px] text-slate-500">Ước tính chi phí</div>
              <div className="mt-0.5 font-mono text-base font-bold text-indigo-600 dark:text-indigo-400">
                {formatUsd(stats.sessionCost)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-100 dark:border-slate-800">
              <div className="text-[10.5px] text-slate-500">Tổng Tokens</div>
              <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white">
                {stats.sessionTokens.toLocaleString()}
              </div>
            </div>
          </div>

          {stats.modelBreakdown.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Phân bổ theo Model
              </div>
              {stats.modelBreakdown.map((item) => {
                const pct =
                  stats.sessionTokens > 0
                    ? Math.max(8, Math.round((item.tokens / stats.sessionTokens) * 100))
                    : 0;
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                        {item.name}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {item.tokens} tok
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Model Parameters */}
        <section className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Sliders className="w-3.5 h-3.5 text-indigo-500" />
            <span>Tham số phản hồi</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                Độ sáng tạo (Temperature)
              </span>
              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {conversation.temperature.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.2}
              step={0.1}
              value={conversation.temperature}
              onChange={(e) =>
                onUpdateConversation({ temperature: parseFloat(e.target.value) })
              }
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Chính xác (0.0)</span>
              <span>Cân bằng (0.7)</span>
              <span>Sáng tạo (1.2)</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              System Prompt (tùy chỉnh)
            </label>
            <textarea
              rows={3}
              value={conversation.customSystemPrompt ?? defaultAgent.systemPrompt}
              onChange={(e) =>
                onUpdateConversation({ customSystemPrompt: e.target.value })
              }
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            />
          </div>
        </section>

        {/* 3. OpenRouter Connection Status */}
        <section className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-soft space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Nguồn API OpenRouter</span>
            </div>
            <button
              type="button"
              onClick={onOpenKeyModal}
              className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Cấu hình
            </button>
          </div>

          <div className="flex items-center justify-between text-xs py-1">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <KeyRound className="w-3.5 h-3.5 text-violet-500" />
              <span>Trạng thái Key</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                hasCustomKey
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hasCustomKey ? 'bg-emerald-500' : 'bg-indigo-500'
                }`}
              />
              {hasCustomKey ? 'Key riêng (∞)' : 'Key hệ thống'}
            </span>
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Gọi trực tiếp qua Cloudflare Pages /api/chat</span>
          </div>
        </section>

        {/* Actions: Export & Wipe */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportMarkdown}
            disabled={conversation.turns.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất .md</span>
          </button>
          <button
            type="button"
            onClick={onClearAllData}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa cục bộ</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
