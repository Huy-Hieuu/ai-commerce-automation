import { CHANNEL_RULES, type ChannelKind, hasDisclosure, unitHash } from '@aca/core';
import { syntheticMetrics } from './synthetic-metrics.ts';
import {
  type ChannelAdapter,
  type DailyMetrics,
  type MetricsRequest,
  PublishRejectedError,
  type PublishRequest,
  type PublishResult,
} from './types.ts';

/**
 * Sandbox for a social channel: enforces the channel's publishing rules and returns a
 * sandbox post id. It has no network code and never posts anything (ADR 007).
 */
export class SandboxSocialAdapter implements ChannelAdapter {
  constructor(
    readonly kind: Exclude<ChannelKind, 'file_export'>,
    /** Typical day-one views for a post on this channel, used for synthetic metrics. */
    private readonly reach: number,
  ) {}

  async publish(request: PublishRequest): Promise<PublishResult> {
    const rules = CHANNEL_RULES[this.kind];
    const problems: string[] = [];
    if (request.item.durationSec > rules.maxDurationSec)
      problems.push(`video longer than ${rules.maxDurationSec}s`);
    if (request.item.caption.length > rules.maxCaptionChars) problems.push('caption too long');
    if (request.item.hashtags.length > rules.maxHashtags)
      problems.push(`more than ${rules.maxHashtags} hashtags`);
    if (rules.requiresDisclosure && !hasDisclosure(request.item.caption, rules))
      problems.push('missing disclosure');
    if (this.kind === 'tiktok_shop' && !request.product.affiliateUrl)
      problems.push('product has no affiliate link');
    if (problems.length)
      throw new PublishRejectedError(`${this.kind} sandbox rejected the post: ${problems.join(', ')}`);

    const externalId = `sbx_${this.kind}_${Math.floor(unitHash(request.publicationId) * 1e12).toString(36)}`;
    return { externalId, externalUrl: `https://sandbox.invalid/${this.kind}/${externalId}` };
  }

  async dailyMetrics(request: MetricsRequest): Promise<DailyMetrics> {
    return syntheticMetrics(request, this.reach);
  }
}
