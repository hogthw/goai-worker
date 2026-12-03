import React from 'react';
import { DomainConfig } from '../types';

interface BrandLogoProps {
  name?: string;
  accentTheme?: DomainConfig['accentTheme'];
  size?: 'sm' | 'md' | 'lg';
  showTag?: boolean;
}

const ACCENT_GRADIENTS: Record<DomainConfig['accentTheme'], string> = {
  indigo: 'from-indigo-600 via-blue-600 to-violet-600',
  blue: 'from-blue-600 via-sky-500 to-indigo-600',
  violet: 'from-violet-600 via-purple-600 to-indigo-600',
  emerald: 'from-emerald-600 via-teal-600 to-cyan-600',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  name = 'GOAI WORKER',
  accentTheme = 'indigo',
  size = 'md',
  showTag = false,
}) => {
  const iconBox =
    size === 'sm' ? 'h-7 w-7 rounded-lg' : size === 'lg' ? 'h-10 w-10 rounded-xl' : 'h-8 w-8 rounded-xl';
  const textSize =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-xl' : 'text-[16.5px]';

  return (
    <div className="inline-flex items-center gap-2 min-w-0 max-w-full select-none">
      <div
        className={`${iconBox} bg-gradient-to-br ${ACCENT_GRADIENTS[accentTheme]} flex items-center justify-center shadow-sm ring-1 ring-inset ring-white/25 shrink-0`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]'}
          aria-hidden="true"
        >
          <path
            d="M12 3L14.6 9.4L21 12L14.6 14.6L12 21L9.4 14.6L3 12L9.4 9.4L12 3Z"
            fill="white"
            fillOpacity="0.96"
          />
          <circle cx="18.5" cy="5.5" r="1.6" fill="white" fillOpacity="0.8" />
        </svg>
      </div>
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <span
          className={`${textSize} font-display font-bold tracking-tight text-slate-900 dark:text-white truncate`}
        >
          {name}
        </span>
        {showTag && (
          <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/70 shrink-0">
            BYOK
          </span>
        )}
      </div>
    </div>
  );
};
