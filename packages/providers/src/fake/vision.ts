import type { VisionCandidate, VisionProvider } from '../types.ts';

/** Ranks by tag overlap with the query. Stands in for a vision model scoring image relevance. */
export class FakeVision implements VisionProvider {
  readonly name = 'fake';

  async rank(query: string, candidates: readonly VisionCandidate[]) {
    const words = new Set(query.toLowerCase().split(/\W+/).filter(Boolean));
    const ranking = candidates
      .map((candidate) => {
        const hits = candidate.tags.filter((tag) => words.has(tag.toLowerCase())).length;
        return { id: candidate.id, score: Math.min(1, 0.3 + hits * 0.25) };
      })
      .sort((a, b) => b.score - a.score);
    return { ranking, usage: { estimated: true, images: candidates.length } };
  }
}
