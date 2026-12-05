import { type Script, type ScriptBrief, unitHash } from '@aca/core';

/**
 * Deterministic stand-in for the script model. Produces varied, schema-valid
 * scripts that only use approved claims and the product's own price facts.
 */
const PAINS: Record<string, string[]> = {
  fashion: ['Nothing to wear again?', 'Closet full, nothing works?', 'Need one piece that does it all?'],
  home: ['Mornings feel rushed?', 'Small space, big mess?', 'Want your place to feel calmer?'],
  beauty: ['Skin feeling dull lately?', 'Routine too complicated?', 'Want a simpler morning routine?'],
  electronics: ['Tired of tangled cables?', 'Commute feels too loud?', 'Need better sound on the go?'],
};

const CTAS = ['Tap the product link', 'Find it in the shop tab'];
/** Size and colour prompts only make sense for apparel. */
const CATEGORY_CTAS: Record<string, string[]> = {
  fashion: ['Check the link for sizes', 'Tap to see colours'],
};

type Angle = { name: string; hook: (b: ScriptBrief, pick: (n: number) => number) => string };

const ANGLES: Angle[] = [
  {
    name: 'Problem / solution',
    hook: (b, pick) => {
      const pains = PAINS[b.product.category] ?? PAINS.fashion!;
      return `${pains[pick(pains.length)]} Meet the ${b.product.title}.`;
    },
  },
  { name: 'First impressions', hook: (b) => `First impressions: the ${b.product.title}` },
  { name: 'Price check', hook: (b) => `Is the ${b.product.title} worth ${b.product.price}?` },
  { name: 'Before you buy', hook: (b) => `Watch this before you buy the ${b.product.title}` },
];

const REASONS_ANGLE: Angle = {
  name: 'Three reasons',
  hook: (b) => `3 reasons I keep reaching for the ${b.product.title}`,
};

const STYLE_ANGLE: Angle = {
  name: 'Style it',
  hook: (b) => `One ${b.product.title}, styled for every plan`,
};

export function writeFakeScript(brief: ScriptBrief): Script {
  const seed = `${brief.product.title}:${brief.templateId}:${brief.variant}`;
  let counter = 0;
  const pick = (n: number) => Math.floor(unitHash(`${seed}:${counter++}`) * n);

  const angles = brief.product.category === 'fashion' ? [...ANGLES, STYLE_ANGLE] : ANGLES;
  const angle =
    brief.templateId === 'three-reasons' ? REASONS_ANGLE : angles[(brief.variant + pick(2)) % angles.length]!;

  const claims = rotate(brief.product.claims, brief.variant).slice(0, 3);
  const features = rotate(brief.product.features, brief.variant + 1);
  const visuals = ['product', 'detail', 'lifestyle'] as const;

  const beats: Script['beats'] = claims.map((claim, i) => ({
    text: sentence(claim.text),
    visual: visuals[i % 3]!,
  }));
  for (const feature of features) {
    if (beats.length >= 3) break;
    beats.push({ text: sentence(feature), visual: visuals[beats.length % 3]! });
  }
  if (brief.templateId !== 'three-reasons') {
    const price = brief.product.discount
      ? `Now ${brief.product.price}, ${brief.product.discount}`
      : `Just ${brief.product.price}`;
    beats.push({ text: price, visual: 'cta' });
  }

  const hook = truncate(angle.hook(brief, pick), 90);
  const ctas = [...CTAS, ...(CATEGORY_CTAS[brief.product.category] ?? [])];
  const summary = claims
    .map((claim) => lowerFirst(claim.text))
    .slice(0, 2)
    .join(', ');
  const caption = [
    `${/[.!?]$/.test(hook) ? hook : `${hook}.`} ${capitalise(summary)}.`,
    `${brief.brand.name} ${brief.product.title}, ${brief.product.price}.`,
    brief.disclosure ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    angle: angle.name,
    hook,
    beats,
    cta: ctas[pick(ctas.length)]!,
    caption,
    hashtags: hashtags(brief).slice(0, brief.maxHashtags),
    claimsUsed: claims.map((claim) => claim.id),
  };
}

function hashtags(brief: ScriptBrief): string[] {
  const fromTitle = brief.product.title
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 3)
    .slice(-1)
    .map((word) => `#${word.replace(/[^\p{L}\p{N}]/gu, '')}`);
  const byCategory: Record<string, string[]> = {
    fashion: ['#ootd', '#styleinspo', '#capsulewardrobe'],
    home: ['#homefinds', '#cozyhome', '#homeupgrade'],
    beauty: ['#skincareroutine', '#glowup', '#selfcare'],
    electronics: ['#techfinds', '#gadgets', '#everydaycarry'],
  };
  const brandTag = `#${brief.brand.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')}`;
  return [...new Set([brandTag, ...fromTitle, ...(byCategory[brief.product.category] ?? [])])];
}

function rotate<T>(items: readonly T[], by: number): T[] {
  if (items.length === 0) return [];
  const offset = by % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function sentence(text: string): string {
  const trimmed = text.trim().replace(/\.$/, '');
  return truncate(capitalise(trimmed), 120);
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** "Sheer finish" -> "sheer finish", but keeps acronyms such as "SPF 50" intact. */
function lowerFirst(text: string): string {
  const first = text.split(/\s|-/)[0] ?? '';
  return first.length > 1 && first === first.toUpperCase()
    ? text
    : text.charAt(0).toLowerCase() + text.slice(1);
}
