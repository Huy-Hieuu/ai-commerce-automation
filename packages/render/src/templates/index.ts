import type { TemplateId } from '@aca/core';
import type { Template } from '../template.ts';
import { spotlight } from './spotlight.ts';
import { threeReasons } from './three-reasons.ts';
import { ugcCaptions } from './ugc-captions.ts';

const REGISTRY: Record<TemplateId, Template> = {
  spotlight,
  'three-reasons': threeReasons,
  'ugc-captions': ugcCaptions,
};

export function getTemplate(id: string): Template {
  const template = REGISTRY[id as TemplateId];
  if (!template) throw new Error(`Unknown template "${id}"`);
  return template;
}
