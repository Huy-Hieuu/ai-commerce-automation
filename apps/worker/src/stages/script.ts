import { discountText, formatPrice, type ScriptBrief, ScriptSchema } from '@aca/core';
import { loadItemContext } from '../item-context.ts';
import type { StageHandler } from '../stage-runner.ts';

const SYSTEM = `You write short-form vertical video scripts for product affiliates.
Rules:
- Use only the facts in the brief. Never invent numbers, prices, discounts, results or endorsements.
- Every product claim must come from brief.product.claims; list the ids you used in "claimsUsed".
- No medical, guarantee, clinical, weight-loss, scarcity or "best in the world" claims.
- Hook under 90 characters, 3 to 5 beats, each beat one short spoken sentence.
- Beat "visual" is one of: product, detail, lifestyle, cta.
- Caption must include the disclosure when one is given. Hashtags start with #.
Reply with JSON: {angle, hook, beats:[{text, visual}], cta, caption, hashtags, claimsUsed}.`;

/** Stage 1: the script model writes hook, beats, call to action and post caption from the brief. */
export const scriptStage: StageHandler = async ({ item, deps, signal }) => {
  const { product, brand, channel, rules } = await loadItemContext(deps, item);
  const disclosure = rules.requiresDisclosure ? '#ad' : null;
  const brief: ScriptBrief = {
    brand: { name: brand.name, voice: brand.voice },
    product: {
      title: product.title,
      category: product.category,
      price: formatPrice(product.priceCents, product.currency),
      discount: discountText(product.priceCents, product.compareAtCents),
      features: product.features,
      claims: product.claims,
    },
    templateId: item.templateId,
    variant: item.variant,
    disclosure,
    maxHashtags: rules.maxHashtags,
  };
  const prompt = `Channel: ${channel.name}. Template: ${item.templateId}. Variant ${item.variant + 1}: choose a different angle per variant.\nBrief:\n${JSON.stringify(brief, null, 2)}`;
  const { value: script, usage } = await deps.providers.llm.generateJson({
    task: 'script',
    system: SYSTEM,
    prompt,
    schema: ScriptSchema,
    input: brief,
    signal,
  });
  // Disclosure is a hard rule; add it deterministically instead of failing the item.
  if (disclosure && !script.caption.toLowerCase().includes(disclosure))
    script.caption = `${script.caption} ${disclosure}`;
  return {
    patch: { script },
    costs: [
      {
        usage: { kind: 'llm', inputTokens: usage.inputTokens, outputTokens: usage.outputTokens },
        estimated: usage.estimated,
      },
    ],
    audit: { provider: deps.providers.llm.name, angle: script.angle },
  };
};
