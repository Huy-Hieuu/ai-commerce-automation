/** Rough token count (about 4 characters per token for English). Used when usage is not metered. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** Speaking time for a line of voice-over, at about 2.6 words per second plus a short pause. */
export function speechSeconds(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1.6, words / 2.6 + 0.35);
}
