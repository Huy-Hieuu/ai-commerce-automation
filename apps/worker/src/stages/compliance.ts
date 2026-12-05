import { evaluateCompliance, priceFacts } from '@aca/core';
import { PermanentError } from '../errors.ts';
import { loadItemContext, loadMedia } from '../item-context.ts';
import type { StageHandler } from '../stage-runner.ts';

/** Stage 3: pre-render gate for claims, numbers, licences, disclosure and caption limits. Not retryable. */
export const complianceStage: StageHandler = async ({ item, deps }) => {
  const { product, channel, rules } = await loadItemContext(deps, item);
  const media = await loadMedia(deps, item.mediaIds);
  const report = evaluateCompliance({
    script: item.script!,
    product: {
      approvedClaimIds: product.claims.map((claim) => claim.id),
      facts: [...product.facts, ...priceFacts(product)],
    },
    media: media.map((asset) => ({ id: asset.title, licence: asset.licence })),
    channelKind: channel.kind,
    channel: rules,
    now: new Date(),
  });
  if (!report.passed) {
    const failed = report.checks.filter((check) => check.status === 'fail').map((check) => check.label);
    throw new PermanentError(`Compliance blocked: ${failed.join(', ')}`, { compliance: report });
  }
  return { patch: { compliance: report }, costs: [], audit: { checks: report.checks.length } };
};
