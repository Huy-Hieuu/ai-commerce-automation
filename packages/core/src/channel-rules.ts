/**
 * Per-channel publishing rules used by compliance and QC. Values are illustrative
 * defaults; verify them against each platform's current policy before going live.
 */
export const CHANNEL_KINDS = ['file_export', 'tiktok_shop', 'instagram_reels'] as const;
export type ChannelKind = (typeof CHANNEL_KINDS)[number];

export interface ChannelRules {
  minDurationSec: number;
  maxDurationSec: number;
  maxCaptionChars: number;
  maxHashtags: number;
  /** Affiliate or paid content must carry a visible disclosure in the caption. */
  requiresDisclosure: boolean;
  disclosureTokens: readonly string[];
  width: number;
  height: number;
}

const VERTICAL = { width: 1080, height: 1920 };
const DISCLOSURE = ['#ad', '#affiliate', '#sponsored', 'commission'];

export const CHANNEL_RULES: Record<ChannelKind, ChannelRules> = {
  file_export: {
    minDurationSec: 5,
    maxDurationSec: 90,
    maxCaptionChars: 2_200,
    maxHashtags: 10,
    requiresDisclosure: false,
    disclosureTokens: DISCLOSURE,
    ...VERTICAL,
  },
  tiktok_shop: {
    minDurationSec: 9,
    maxDurationSec: 60,
    maxCaptionChars: 2_200,
    maxHashtags: 6,
    requiresDisclosure: true,
    disclosureTokens: DISCLOSURE,
    ...VERTICAL,
  },
  instagram_reels: {
    minDurationSec: 5,
    maxDurationSec: 90,
    maxCaptionChars: 2_200,
    maxHashtags: 5,
    requiresDisclosure: true,
    disclosureTokens: DISCLOSURE,
    ...VERTICAL,
  },
};

export function hasDisclosure(caption: string, rules: ChannelRules): boolean {
  const lower = caption.toLowerCase();
  return rules.disclosureTokens.some((token) => lower.includes(token));
}
