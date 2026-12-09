/** Video templates the renderer implements. Ids are stable; they are stored on every content item. */
export const TEMPLATES = [
  {
    id: 'spotlight',
    name: 'Spotlight',
    description: 'Editorial product cards, serif titles, kinetic captions and a price-led end card.',
    tone: 'Premium, calm',
  },
  {
    id: 'three-reasons',
    name: 'Three reasons',
    description: 'Dark product cards with numbered details and timed word emphasis.',
    tone: 'Informative, punchy',
  },
  {
    id: 'ugc-captions',
    name: 'Creator captions',
    description: 'Rounded product cards with conversational kinetic captions for authorised media.',
    tone: 'Casual, native',
  },
] as const;

export type TemplateId = (typeof TEMPLATES)[number]['id'];
export const TEMPLATE_IDS = TEMPLATES.map((template) => template.id) as TemplateId[];

export function isTemplateId(value: string): value is TemplateId {
  return (TEMPLATE_IDS as string[]).includes(value);
}
