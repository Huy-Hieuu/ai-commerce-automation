import { z } from 'zod';

/** Visual slot a script beat asks the template to fill. */
export const BEAT_VISUALS = ['product', 'detail', 'lifestyle', 'cta'] as const;
export type BeatVisual = (typeof BEAT_VISUALS)[number];

export const ScriptSchema = z.object({
  angle: z.string().min(2).max(60),
  hook: z.string().min(3).max(90),
  beats: z
    .array(
      z.object({
        text: z.string().min(2).max(140),
        visual: z.enum(BEAT_VISUALS),
      }),
    )
    .min(3)
    .max(7),
  cta: z.string().min(2).max(60),
  caption: z.string().min(2).max(2_200),
  hashtags: z.array(z.string().regex(/^#[\p{L}\p{N}_]+$/u)).max(10),
  /** Ids of approved product claims the script relies on. Checked by compliance. */
  claimsUsed: z.array(z.string()),
});
export type Script = z.infer<typeof ScriptSchema>;

/** Every piece of text a viewer will see or hear, for claim scanning. */
export function scriptTexts(script: Script): string[] {
  return [script.hook, ...script.beats.map((beat) => beat.text), script.cta, script.caption];
}

/** Spoken/on-screen lines in playback order: hook, beats, call to action. */
export function scriptLines(script: Script): string[] {
  return [script.hook, ...script.beats.map((beat) => beat.text), script.cta];
}

/** Everything the script writer may use. Anything not in here must not appear in the script. */
export interface ScriptBrief {
  brand: { name: string; voice: string };
  product: {
    title: string;
    category: string;
    /** Display price, e.g. "$39". Must also appear in the product facts. */
    price: string;
    /** Display discount, e.g. "30% off", when the product is on sale. */
    discount?: string;
    features: string[];
    claims: { id: string; text: string }[];
  };
  templateId: string;
  variant: number;
  /** Disclosure the caption must carry, or null when the channel does not require one. */
  disclosure: string | null;
  maxHashtags: number;
}
