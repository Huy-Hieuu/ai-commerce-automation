import type { ChannelKind } from '@aca/core';
import type { Storage } from '@aca/storage';
import { FileExportAdapter } from './file-export.ts';
import { SandboxSocialAdapter } from './sandbox.ts';
import type { ChannelAdapter } from './types.ts';

export * from './synthetic-metrics.ts';
export * from './types.ts';
export { FileExportAdapter, SandboxSocialAdapter };

/** Typical day-one views per sandbox post, the scale of synthetic metrics. */
export const SANDBOX_REACH = { tiktok_shop: 2_400, instagram_reels: 1_100 } as const;

export function createChannelAdapters(storage: Storage): Record<ChannelKind, ChannelAdapter> {
  return {
    file_export: new FileExportAdapter(storage),
    tiktok_shop: new SandboxSocialAdapter('tiktok_shop', SANDBOX_REACH.tiktok_shop),
    instagram_reels: new SandboxSocialAdapter('instagram_reels', SANDBOX_REACH.instagram_reels),
  };
}
