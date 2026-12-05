import {
  type CaptionOverlay,
  coverImage,
  type FrameContext,
  HEIGHT,
  progressBars,
  SHADOW_FILTER,
  svgDoc,
  type Template,
  WIDTH,
} from '../template.ts';
import { fitText, textBlock, textWidth } from '../text-layout.ts';

const INK = '#16130f';
const CREAM = '#f4eee6';

/** Premium and calm: full-bleed photography, serif hook, editorial end card. */
export const spotlight: Template = {
  id: 'spotlight',
  transition: 'fade',
  zoom: 0.07,
  captionsOn: ['beat'],
  captionWords: 5,

  frame(ctx) {
    if (ctx.kind === 'cta') return endCard(ctx);
    const image = coverImage(ctx.image, 0, 0, WIDTH, HEIGHT);
    const defs = `${image.defs}
      <linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}" stop-opacity="0.6"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient>
      <linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity="${ctx.kind === 'hook' ? 0.92 : 0.7}"/></linearGradient>`;
    const brand = `<circle cx="78" cy="176" r="9" fill="${ctx.brand.accent}"/>${textBlock([ctx.brand.name.toUpperCase()], { x: 102, y: 187, fontSize: 30, lineHeight: 0, family: 'Inter', weight: 600, fill: '#ffffff', letterSpacing: 6 })}`;
    let body = `${image.body}<rect width="${WIDTH}" height="420" fill="url(#top)"/><rect y="${ctx.kind === 'hook' ? 760 : 1060}" width="${WIDTH}" height="${ctx.kind === 'hook' ? 1160 : 860}" fill="url(#bottom)"/>${brand}`;
    if (ctx.kind === 'beat') body += progressBars(ctx.index, ctx.beatCount);
    if (ctx.kind === 'hook') {
      const fit = fitText(ctx.text, { maxWidth: 920, maxLines: 4, maxSize: 132, minSize: 76, face: 'serif' });
      const lineHeight = fit.fontSize * 1.04;
      const top = 1530 - lineHeight * (fit.lines.length - 1);
      const chip = ctx.angle.toUpperCase();
      const chipWidth = Math.ceil(textWidth(chip, 26, 'inter-semibold') + chip.length * 3 + 56);
      body += `<rect x="72" y="${top - fit.fontSize - 96}" width="${chipWidth}" height="58" rx="29" fill="${ctx.brand.accent}"/>`;
      body += textBlock([chip], {
        x: 100,
        y: top - fit.fontSize - 57,
        fontSize: 26,
        lineHeight: 0,
        family: 'Inter',
        weight: 600,
        fill: '#ffffff',
        letterSpacing: 3,
      });
      body += textBlock(fit.lines, {
        x: 72,
        y: top,
        fontSize: fit.fontSize,
        lineHeight,
        family: 'Instrument Serif',
        fill: '#ffffff',
      });
    }
    return svgDoc(body, defs);
  },

  caption(text): CaptionOverlay {
    const fit = fitText(text, {
      maxWidth: 900,
      maxLines: 2,
      maxSize: 66,
      minSize: 48,
      face: 'inter-extrabold',
    });
    const lineHeight = fit.fontSize * 1.18;
    const height = 320;
    const y0 = height / 2 - ((fit.lines.length - 1) * lineHeight) / 2 + fit.fontSize * 0.35;
    const defs =
      '<filter id="glow" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="10" flood-color="#000" flood-opacity="0.55"/></filter>';
    const body = textBlock(fit.lines, {
      x: WIDTH / 2,
      y: y0,
      fontSize: fit.fontSize,
      lineHeight,
      family: 'Inter',
      weight: 800,
      fill: '#ffffff',
      anchor: 'middle',
      extra: 'filter="url(#glow)"',
    });
    return { svg: svgDoc(body, defs, height), y: 1230 };
  },
};

function endCard(ctx: FrameContext): string {
  const image = coverImage(ctx.image, 150, 250, 780, 860, 44);
  const title = fitText(ctx.product.title, {
    maxWidth: 900,
    maxLines: 2,
    maxSize: 92,
    minSize: 60,
    face: 'serif',
  });
  const titleTop = 1250;
  const priceY = titleTop + (title.lines.length - 1) * title.fontSize * 1.05 + 170;
  let body = `<rect width="${WIDTH}" height="${HEIGHT}" fill="${CREAM}"/>`;
  body += `<rect x="150" y="250" width="780" height="860" rx="44" fill="#000" filter="url(#shadow)"/>${image.body}`;
  body += textBlock([ctx.brand.name.toUpperCase()], {
    x: WIDTH / 2,
    y: 180,
    fontSize: 30,
    lineHeight: 0,
    family: 'Inter',
    weight: 600,
    fill: INK,
    anchor: 'middle',
    letterSpacing: 8,
  });
  body += textBlock(title.lines, {
    x: WIDTH / 2,
    y: titleTop,
    fontSize: title.fontSize,
    lineHeight: title.fontSize * 1.05,
    family: 'Instrument Serif',
    fill: INK,
    anchor: 'middle',
  });
  body += textBlock([ctx.product.price], {
    x: WIDTH / 2,
    y: priceY,
    fontSize: 140,
    lineHeight: 0,
    family: 'Anton',
    fill: ctx.brand.accent,
    anchor: 'middle',
  });
  if (ctx.product.discount) {
    const label = ctx.product.discount.toUpperCase();
    const w = label.length * 22 + 60;
    body += `<rect x="${WIDTH / 2 - w / 2}" y="${priceY + 34}" width="${w}" height="60" rx="30" fill="${INK}"/>`;
    body += textBlock([label], {
      x: WIDTH / 2,
      y: priceY + 75,
      fontSize: 30,
      lineHeight: 0,
      family: 'Inter',
      weight: 800,
      fill: '#ffffff',
      anchor: 'middle',
      letterSpacing: 2,
    });
  }
  body += `<rect x="170" y="1660" width="740" height="124" rx="62" fill="${ctx.brand.accent}"/>`;
  body += textBlock([`${ctx.text}  →`], {
    x: WIDTH / 2,
    y: 1737,
    fontSize: 44,
    lineHeight: 0,
    family: 'Inter',
    weight: 800,
    fill: '#ffffff',
    anchor: 'middle',
  });
  return svgDoc(body, `${image.defs}${SHADOW_FILTER}`);
}
