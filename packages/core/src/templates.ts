/** Video templates the renderer implements. Ids are stable; they are stored on every content item. */
export const TEMPLATES = [
  {
    id: 'spotlight',
    name: 'Spotlight',
    description: 'Hero product shots with slow push-ins, bold hook, price badge and an end card.',
    tone: 'Premium, calm',
  },
  {
    id: 'three-reasons',
    name: 'Three reasons',
    description: 'Numbered reason cards over a split layout. Good for feature-heavy products.',
    tone: 'Informative, punchy',
  },
  {
    id: 'ugc-captions',
    name: 'Creator captions',
    description:
      'Full-bleed slideshow with large creator-style captions, built for authorised creator media.',
    tone: 'Casual, native',
  },
] as const;

export type TemplateId = (typeof TEMPLATES)[number]['id'];
export const TEMPLATE_IDS = TEMPLATES.map((template) => template.id) as TemplateId[];

export function isTemplateId(value: string): value is TemplateId {
  return (TEMPLATE_IDS as string[]).includes(value);
}
