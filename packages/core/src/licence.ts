import type { ChannelKind } from './channel-rules.ts';

/**
 * Every media file in the library carries a licence. Nothing without a valid,
 * unexpired licence that covers the target channel may be used in a render.
 */
export const LICENCE_TYPES = [
  'owned',
  'generated',
  'cc0',
  'licensed',
  'creator_authorised',
  'brand_supplied',
] as const;
export type LicenceType = (typeof LICENCE_TYPES)[number];

export interface Licence {
  type: LicenceType;
  /** Who grants the rights: the brand, a creator, a stock provider, or this system for generated media. */
  holder: string;
  /** Where the proof lives: contract id, stock receipt, generation run id. */
  reference: string;
  /** ISO date. Absent means perpetual. */
  expiresAt?: string;
  /** Channels the licence covers. `*` means all. */
  channels: readonly (ChannelKind | '*')[];
  commercialUse: boolean;
}

export interface LicenceProblem {
  code: 'expired' | 'channel_not_covered' | 'no_commercial_use' | 'missing_reference';
  message: string;
}

export function licenceProblems(licence: Licence, channel: ChannelKind, now: Date): LicenceProblem[] {
  const problems: LicenceProblem[] = [];
  if (!licence.commercialUse) {
    problems.push({
      code: 'no_commercial_use',
      message: `${licence.type} licence does not allow commercial use`,
    });
  }
  if (licence.expiresAt && new Date(licence.expiresAt).getTime() <= now.getTime()) {
    problems.push({ code: 'expired', message: `Licence expired on ${licence.expiresAt}` });
  }
  if (!licence.channels.includes('*') && !licence.channels.includes(channel)) {
    problems.push({ code: 'channel_not_covered', message: `Licence does not cover ${channel}` });
  }
  if (!licence.reference.trim()) {
    problems.push({ code: 'missing_reference', message: 'Licence has no proof reference' });
  }
  return problems;
}
