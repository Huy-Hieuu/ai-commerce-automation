import type { ItemState } from '@aca/core';

export function money(usd: number | null | undefined, digits = 2): string {
  if (usd == null || Number.isNaN(usd)) return '-';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(usd);
}

export const price = (cents: number) => money(cents / 100, cents % 100 === 0 ? 0 : 2);

export const percent = (value: number | null | undefined, digits = 0) =>
  value == null ? '-' : `${(value * 100).toFixed(digits)}%`;

export const count = (value: number) => new Intl.NumberFormat('en-US').format(value);

export function seconds(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 120_000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms / 60_000)}m`;
}

export function ago(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  if (diff < 45_000) return 'just now';
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Board lanes in pipeline order. Each production stage keeps one colour everywhere in the console. */
export const LANES: { id: string; label: string; states: ItemState[]; tone: string }[] = [
  { id: 'script', label: 'Script', states: ['script'], tone: 'script' },
  { id: 'source', label: 'Sourcing', states: ['source'], tone: 'source' },
  { id: 'compliance', label: 'Compliance', states: ['compliance'], tone: 'compliance' },
  { id: 'render', label: 'Render', states: ['render'], tone: 'render' },
  { id: 'caption', label: 'Captions', states: ['caption'], tone: 'caption' },
  { id: 'qc', label: 'Auto QC', states: ['qc'], tone: 'qc' },
  { id: 'review', label: 'Review', states: ['review'], tone: 'review' },
  { id: 'scheduled', label: 'Approved', states: ['approved', 'scheduled'], tone: 'done' },
  { id: 'published', label: 'Published', states: ['published'], tone: 'done' },
];

export const STATE_TONE: Record<ItemState, string> = {
  script: 'script',
  source: 'source',
  compliance: 'compliance',
  render: 'render',
  caption: 'caption',
  qc: 'qc',
  review: 'review',
  approved: 'done',
  scheduled: 'done',
  published: 'done',
  rejected: 'muted',
  failed: 'fail',
};

export const STATE_LABEL: Record<ItemState, string> = {
  script: 'Writing script',
  source: 'Sourcing media',
  compliance: 'Compliance check',
  render: 'Rendering',
  caption: 'Captioning',
  qc: 'Auto QC',
  review: 'Waiting for review',
  approved: 'Approved',
  scheduled: 'Scheduled',
  published: 'Published',
  rejected: 'Rejected',
  failed: 'Failed',
};

export const CHANNEL_LABEL: Record<string, string> = {
  tiktok_shop: 'TikTok Shop',
  instagram_reels: 'Instagram Reels',
  file_export: 'File export',
};

/** Cost ledger kinds in plain words. */
export const COST_LABEL: Record<string, string> = {
  review: 'Human review',
  vision: 'Visual QC model',
  tts: 'Voiceover',
  image: 'Image generation',
  llm: 'Script writing',
  render: 'Rendering',
  storage: 'Storage',
};

export const STAGE_LABEL: Record<string, string> = {
  script: 'Script',
  source: 'Sourcing',
  compliance: 'Compliance',
  render: 'Render',
  caption: 'Captions',
  qc: 'Auto QC',
  publish: 'Publish',
  metrics: 'Metrics',
  webhook: 'Webhooks',
};

/** Compact numbers for big counts: 1.2k, 3.4M. */
export const compact = (value: number) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

export const plural = (n: number, word: string) => `${count(n)} ${n === 1 ? word : `${word}s`}`;

/** API messages name channels by id ("tiktok_shop"); show the names people know. */
export const readable = (text: string) =>
  Object.entries(CHANNEL_LABEL).reduce((out, [kind, label]) => out.replaceAll(kind, label), text);

/** Seconds as a player timecode: 0:07, 1:12. */
export function timecode(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
