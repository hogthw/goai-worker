import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { ModelConfig } from '../../types';
import { getModelById, OPENROUTER_MODEL_GROUPS } from '../../data/models';

interface ModelSelectorProps {
  value: string;
  onChange: (modelId: string) => void;
  disabled?: boolean;
  labelPrefix?: string;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  labelPrefix,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = getModelById(value);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (modelId: string) => {
    onChange(modelId);
    setOpen(false);
  };

  const renderModelOption = (model: ModelConfig) => {
    const isSelected = model.id === selected.id;
    const tagline = model.tagline || model.badge || '';

    return (
      <button
        key={model.id}
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={() => handleSelect(model.id)}
        className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-center justify-between gap-3 ${
          isSelected
            ? 'bg-indigo-50/90 dark:bg-indigo-950/60 ring-1 ring-indigo-300/80 dark:ring-indigo-700/80'
            : 'hover:bg-slate-100/85 dark:hover:bg-slate-800/80'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {model.name}
          </div>
          {tagline && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {tagline}
            </div>
          )}
        </div>
        {isSelected && (
          <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
        )}
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={labelPrefix || 'Chọn mô hình AI'}
        className={`inline-flex items-center gap-2 pl-3 pr-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 transition-colors disabled:opacity-60 max-w-[240px] sm:max-w-[310px] ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/20'
            : 'border-slate-200/90 dark:border-slate-700/90 hover:border-indigo-300 dark:hover:border-indigo-700'
        }`}
      >
        <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0" />
        <span className="truncate">{selected.name}</span>
        {selected.tagline && (
          <span className="hidden md:inline text-[11px] font-normal text-slate-400 dark:text-slate-500 truncate">
            — {selected.tagline}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={labelPrefix || 'Danh sách mô hình OpenRouter'}
          className="absolute left-0 mt-2 z-50 w-[300px] sm:w-[340px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-elevated overflow-hidden animate-fade-in"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-violet-500" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              OpenRouter Models
            </span>
          </div>

          <div className="max-h-[420px] overflow-y-auto p-2 space-y-2.5">
            {OPENROUTER_MODEL_GROUPS.map((group) => (
              <div key={group.tier} className="space-y-0.5">
                <div className="px-2.5 py-1 text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                  {group.label}
                </div>
                {group.models.map((m) => renderModelOption(m))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
