import {
  type CaptionOverlay,
  coverImage,
  type FrameContext,
  HEIGHT,
  svgDoc,
  type Template,
  WIDTH,
} from '../template.ts';
import { escapeXml, fitText, textBlock, textWidth } from '../text-layout.ts';

const HIGHLIGHT = '#ffe14d';
const STROKE = 'stroke="#000000" stroke-width="12" stroke-linejoin="round" paint-order="stroke"';

/** Casual and native: full-bleed media, creator handle, big stroked captions mid-screen. */
export const ugcCaptions: Template = {
  id: 'ugc-captions',
  transition: 'smoothup',
  zoom: 0.09,
  captionsOn: ['beat'],
  captionWords: 3,

  frame(ctx) {
    const image = coverImage(ctx.image, 0, 0, WIDTH, HEIGHT);
    const dim = ctx.kind === 'cta' ? 0.55 : ctx.kind === 'hook' ? 0.3 : 0.08;
    let body = `${image.body}<rect width="${WIDTH}" height="${HEIGHT}" fill="#000" opacity="${dim}"/>${handle(ctx)}`;
    if (ctx.kind === 'hook') body += stroked(ctx.text.toUpperCase(), 820, 120, 4);
    if (ctx.kind === 'cta') {
      body += textBlock([ctx.product.title], {
        x: WIDTH / 2,
        y: 760,
        fontSize: 48,
        lineHeight: 0,
        family: 'Inter',
        weight: 600,
        fill: '#ffffff',
        anchor: 'middle',
      });
      body += textBlock([ctx.product.price], {
        x: WIDTH / 2,
        y: 960,
        fontSize: 200,
        lineHeight: 0,
        family: 'Anton',
        fill: '#ffffff',
        anchor: 'middle',
        extra: STROKE,
      });
      if (ctx.product.discount) {
        body += textBlock([ctx.product.discount.toUpperCase()], {
          x: WIDTH / 2,
          y: 1050,
          fontSize: 56,
          lineHeight: 0,
          family: 'Anton',
          fill: HIGHLIGHT,
          anchor: 'middle',
          extra: STROKE,
        });
      }
      body += stroked(ctx.text.toUpperCase(), 1240, 88, 2, HIGHLIGHT);
    }
    return svgDoc(body, image.defs);
  },

  caption(text): CaptionOverlay {
    const fit = fitText(text.toUpperCase(), {
      maxWidth: 900,
      maxLines: 2,
      maxSize: 104,
      minSize: 72,
      face: 'anton',
    });
    const lineHeight = fit.fontSize * 1.08;
    const longest = text
      .toUpperCase()
      .split(/\s+/)
      .reduce((a, b) => (b.replace(/\W/g, '').length > a.replace(/\W/g, '').length ? b : a), '');
    const lines = fit.lines
      .map((line, i) => {
        const words = line
          .split(' ')
          .map((word) => `<tspan${word === longest ? ` fill="${HIGHLIGHT}"` : ''}>${escapeXml(word)}</tspan>`)
          .join(' ');
        return `<tspan x="${WIDTH / 2}" dy="${i === 0 ? 0 : lineHeight}">${words}</tspan>`;
      })
      .join('');
    const height = 300;
    const y0 = height / 2 - ((fit.lines.length - 1) * lineHeight) / 2 + fit.fontSize * 0.36;
    const body = `<text x="${WIDTH / 2}" y="${y0}" font-family="Anton" font-size="${fit.fontSize}" fill="#ffffff" text-anchor="middle" ${STROKE}>${lines}</text>`;
    return { svg: svgDoc(body, '', height), y: 1000 };
  },
};

function handle(ctx: FrameContext): string {
  const initial = ctx.brand.name.charAt(0).toUpperCase();
  // A dark pill keeps the handle readable on light media.
  const pillWidth = Math.ceil(textWidth(ctx.brand.handle, 36, 'inter-semibold') + 136);
  return `<rect x="56" y="128" width="${pillWidth}" height="96" rx="48" fill="#000000" fill-opacity="0.38"/><circle cx="104" cy="176" r="40" fill="${ctx.brand.accent}" stroke="#ffffff" stroke-width="4"/>${textBlock([initial], { x: 104, y: 191, fontSize: 42, lineHeight: 0, family: 'Inter', weight: 800, fill: '#ffffff', anchor: 'middle' })}${textBlock([ctx.brand.handle], { x: 164, y: 188, fontSize: 36, lineHeight: 0, family: 'Inter', weight: 600, fill: '#ffffff', extra: 'stroke="#000" stroke-opacity="0.25" stroke-width="2" paint-order="stroke"' })}`;
}

function stroked(text: string, centerY: number, maxSize: number, maxLines: number, fill = '#ffffff'): string {
  const fit = fitText(text, { maxWidth: 920, maxLines, maxSize, minSize: 64, face: 'anton' });
  const lineHeight = fit.fontSize * 1.08;
  const top = centerY - ((fit.lines.length - 1) * lineHeight) / 2;
  return textBlock(fit.lines, {
    x: WIDTH / 2,
    y: top,
    fontSize: fit.fontSize,
    lineHeight,
    family: 'Anton',
    fill,
    anchor: 'middle',
    extra: STROKE,
  });
}
