import { CHANNEL_RULES, evaluateCompliance, type ScriptBrief, ScriptSchema, scriptLines } from '@aca/core';
import { describe, expect, it } from 'vitest';
import { createProviders } from './factory.ts';
import { wavDurationSec } from './wav.ts';

const brief: ScriptBrief = {
  brand: { name: 'Lune Atelier', voice: 'warm, confident' },
  product: {
    title: 'Relaxed Linen Shirt',
    category: 'fashion',
    price: '$39',
    discount: '30% off',
    features: ['Two chest pockets', 'Mother-of-pearl buttons', 'Relaxed fit'],
    claims: [
      { id: 'breathable', text: 'Breathable European linen' },
      { id: 'softens', text: 'Gets softer with every wash' },
      { id: 'washable', text: 'Machine washable' },
    ],
  },
  templateId: 'spotlight',
  variant: 0,
  disclosure: '#ad',
  maxHashtags: 6,
};

describe('fake providers', () => {
  const providers = createProviders({});

  it('writes schema-valid scripts that pass compliance for every template and variant', async () => {
    for (const templateId of ['spotlight', 'three-reasons', 'ugc-captions']) {
      for (let variant = 0; variant < 4; variant++) {
        const { value } = await providers.llm.generateJson({
          task: 'script',
          system: 's',
          prompt: 'p',
          schema: ScriptSchema,
          input: { ...brief, templateId, variant },
        });
        const report = evaluateCompliance({
          script: value,
          product: {
            approvedClaimIds: brief.product.claims.map((c) => c.id),
            facts: ['Price $39', 'Save 30%'],
          },
          media: [
            {
              id: 'm',
              licence: { type: 'owned', holder: 'x', reference: 'r', channels: ['*'], commercialUse: true },
            },
          ],
          channelKind: 'tiktok_shop',
          channel: CHANNEL_RULES.tiktok_shop,
          now: new Date(),
        });
        expect(
          report.checks.filter((c) => c.status === 'fail'),
          `${templateId}/${variant}`,
        ).toEqual([]);
      }
    }
  });

  it('varies hooks across variants', async () => {
    const hooks = new Set<string>();
    for (let variant = 0; variant < 4; variant++) {
      const { value } = await providers.llm.generateJson({
        task: 'script',
        system: '',
        prompt: '',
        schema: ScriptSchema,
        input: { ...brief, variant },
      });
      hooks.add(value.hook);
      expect(scriptLines(value).length).toBeGreaterThanOrEqual(5);
    }
    expect(hooks.size).toBeGreaterThan(1);
  });

  it('keeps apparel prompts off other categories and punctuates the hook in captions', async () => {
    const beauty = {
      ...brief,
      product: { ...brief.product, title: 'Daily Mineral Sunscreen SPF 50', category: 'beauty' },
    };
    for (const templateId of ['spotlight', 'three-reasons', 'ugc-captions']) {
      for (let variant = 0; variant < 8; variant++) {
        const { value } = await providers.llm.generateJson({
          task: 'script',
          system: '',
          prompt: '',
          schema: ScriptSchema,
          input: { ...beauty, templateId, variant },
        });
        expect(value.cta).not.toMatch(/sizes|colours/);
        expect(value.caption.startsWith(value.hook)).toBe(true);
        expect(value.caption.slice(value.hook.length)).toMatch(/^[.!?]? [A-Z]/);
      }
    }
  });

  it('reports usage for cost tracking', async () => {
    const tts = await providers.tts.synthesize('Breathable European linen', {});
    expect(wavDurationSec(tts.audio)).toBeCloseTo(tts.durationSec, 2);
    expect(tts.usage.characters).toBe(25);
    const image = await providers.image.generate('soft linen background', {
      width: 64,
      height: 96,
      seed: 's',
    });
    expect(image.png.subarray(1, 4).toString()).toBe('PNG');
  });

  it('refuses half-configured real drivers', () => {
    expect(() => createProviders({ LLM_PROVIDER: 'openai' })).toThrow(/OPENAI_API_KEY/);
    expect(() => createProviders({ TTS_PROVIDER: 'openai_compatible' })).toThrow(/BASE_URL/);
    expect(() => createProviders({ IMAGE_PROVIDER: 'magic' })).toThrow(/Unknown/);
  });
});
