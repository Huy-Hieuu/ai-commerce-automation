import type { ChannelKind } from './channel-rules.ts';
import { type ChannelRules, hasDisclosure } from './channel-rules.ts';
import { scanBannedClaims, unbackedNumbers, unsupportedClaims } from './claims.ts';
import { type Licence, licenceProblems } from './licence.ts';
import { type Check, type Report, toReport } from './report.ts';
import { type Script, scriptTexts } from './script.ts';

export interface ComplianceInput {
  script: Script;
  product: {
    approvedClaimIds: readonly string[];
    /** Human-readable facts (price, discount, specs) that numbers in the script must match. */
    facts: readonly string[];
  };
  media: readonly { id: string; licence: Licence }[];
  channelKind: ChannelKind;
  channel: ChannelRules;
  now: Date;
}

/**
 * Pre-render gate. A failure here is not retryable: the script or media must change,
 * so the item is failed and waits for a human edit.
 */
export function evaluateCompliance(input: ComplianceInput): Report {
  const { script, product, media, channel, channelKind, now } = input;
  const texts = scriptTexts(script);
  const checks: Check[] = [];

  const banned = texts.flatMap((text) => scanBannedClaims(text));
  checks.push({
    id: 'banned_claims',
    label: 'Banned claims',
    status: banned.length ? 'fail' : 'pass',
    detail: banned.length ? banned.map((f) => `"${f.match}": ${f.reason}`).join('; ') : 'None found',
  });

  const unsupported = unsupportedClaims(script.claimsUsed, product.approvedClaimIds);
  checks.push({
    id: 'claim_support',
    label: 'Claims backed by product sheet',
    status: unsupported.length ? 'fail' : 'pass',
    detail: unsupported.length
      ? `Not approved for this product: ${unsupported.join(', ')}`
      : `${script.claimsUsed.length} claims, all approved`,
  });

  const numbers = texts.flatMap((text) => unbackedNumbers(text, product.facts));
  checks.push({
    id: 'numbers',
    label: 'Prices and numbers match facts',
    status: numbers.length ? 'fail' : 'pass',
    detail: numbers.length
      ? `Not in product facts: ${[...new Set(numbers)].join(', ')}`
      : 'All numbers match',
  });

  const licenceIssues = media.flatMap((item) =>
    licenceProblems(item.licence, channelKind, now).map((problem) => `${item.id}: ${problem.message}`),
  );
  checks.push({
    id: 'media_licences',
    label: 'Media licences',
    status: media.length === 0 || licenceIssues.length ? 'fail' : 'pass',
    detail:
      media.length === 0
        ? 'No media selected'
        : licenceIssues.length
          ? licenceIssues.join('; ')
          : `${media.length} files, all licensed for ${channelKind}`,
  });

  const disclosed = hasDisclosure(script.caption, channel);
  checks.push({
    id: 'disclosure',
    label: 'Affiliate disclosure',
    status: channel.requiresDisclosure && !disclosed ? 'fail' : 'pass',
    detail: channel.requiresDisclosure
      ? disclosed
        ? 'Disclosure present'
        : 'Caption needs #ad or similar'
      : 'Not required',
  });

  const tagsOk =
    script.hashtags.length <= channel.maxHashtags && script.caption.length <= channel.maxCaptionChars;
  checks.push({
    id: 'caption_limits',
    label: 'Caption and hashtag limits',
    status: tagsOk ? 'pass' : 'fail',
    detail: `${script.caption.length}/${channel.maxCaptionChars} chars, ${script.hashtags.length}/${channel.maxHashtags} hashtags`,
  });

  return toReport(checks);
}
