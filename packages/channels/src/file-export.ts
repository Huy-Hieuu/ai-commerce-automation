import type { Storage } from '@aca/storage';
import type { ChannelAdapter, DailyMetrics, PublishRequest, PublishResult } from './types.ts';

/**
 * Writes a ready-to-post package (video, thumbnail, captions, manifest) to storage,
 * for a CMS, a scheduler, or a person with an authorised account to pick up.
 */
export class FileExportAdapter implements ChannelAdapter {
  readonly kind = 'file_export' as const;

  constructor(private readonly storage: Storage) {}

  async publish(request: PublishRequest): Promise<PublishResult> {
    const day = new Date().toISOString().slice(0, 10);
    const prefix = `exports/${request.channel.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}/${day}/${request.item.id}`;
    const files = [
      { from: request.item.videoKey, to: `${prefix}/video.mp4`, type: 'video/mp4' },
      { from: request.item.thumbnailKey, to: `${prefix}/thumbnail.png`, type: 'image/png' },
      { from: request.item.captionsKey, to: `${prefix}/captions.vtt`, type: 'text/vtt' },
    ];
    for (const file of files) await this.storage.put(file.to, await this.storage.get(file.from), file.type);
    const manifest = {
      publicationId: request.publicationId,
      product: request.product,
      caption: request.item.caption,
      hashtags: request.item.hashtags,
      durationSec: request.item.durationSec,
      files: files.map((file) => file.to),
      exportedAt: new Date().toISOString(),
    };
    await this.storage.put(`${prefix}/manifest.json`, JSON.stringify(manifest, null, 2), 'application/json');
    return { externalId: prefix, externalUrl: `s3://${this.storage.config.bucket}/${prefix}/manifest.json` };
  }

  /** Exported files have no audience of their own; performance comes from wherever they are posted. */
  async dailyMetrics(): Promise<DailyMetrics> {
    return {
      views: 0,
      clicks: 0,
      orders: 0,
      gmvCents: 0,
      commissionCents: 0,
      settledCommissionCents: 0,
      synthetic: false,
    };
  }
}
