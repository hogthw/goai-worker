import { ModelConfig, ProviderId } from '../types';
import {
  calculateCostUsd,
  DEFAULT_OPENROUTER_MODEL_ID,
  estimateTokens,
  OPENROUTER_DEFAULT_MODELS,
  OPENROUTER_MODEL_GROUPS,
} from '../services/aiClient';

export {
  calculateCostUsd,
  DEFAULT_OPENROUTER_MODEL_ID,
  estimateTokens,
  OPENROUTER_DEFAULT_MODELS,
  OPENROUTER_MODEL_GROUPS,
};

export const PROVIDER_META: Record<
  ProviderId,
  {
    name: string;
    shortName: string;
    placeholder: string;
    docsUrl: string;
    endpointHint: string;
    dotColor: string;
    badgeBg: string;
  }
> = {
  openrouter: {
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    endpointHint: 'https://openrouter.ai/api/v1/chat/completions',
    dotColor: 'bg-violet-500',
    badgeBg:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
  },
  openai: {
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    endpointHint: 'https://openrouter.ai/api/v1/chat/completions',
    dotColor: 'bg-violet-500',
    badgeBg:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
  },
  anthropic: {
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    endpointHint: 'https://openrouter.ai/api/v1/chat/completions',
    dotColor: 'bg-violet-500',
    badgeBg:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
  },
  google: {
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    endpointHint: 'https://openrouter.ai/api/v1/chat/completions',
    dotColor: 'bg-violet-500',
    badgeBg:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
  },
  custom: {
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    endpointHint: 'https://openrouter.ai/api/v1/chat/completions',
    dotColor: 'bg-violet-500',
    badgeBg:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
  },
};

export const MODELS: ModelConfig[] = [...OPENROUTER_DEFAULT_MODELS];

export function getModelById(id: string): ModelConfig {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}

export function formatUsd(cost: number): string {
  if (cost === 0) return '$0.0000';
  if (cost < 0.0001) return '<$0.0001';
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(3)}`;
}
