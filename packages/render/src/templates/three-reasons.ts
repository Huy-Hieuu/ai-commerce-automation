import {
  type CaptionOverlay,
  coverImage,
  type FrameContext,
  HEIGHT,
  SHADOW_FILTER,
  svgDoc,
  type Template,
  WIDTH,
} from '../template.ts';
import { fitText, textBlock } from '../text-layout.ts';

const INK = '#121212';
const PAPER = '#f6f3ee';

/** Informative and punchy: photo card on top, numbered reason panel below. */
export const threeReasons: Template = {
  id: 'three-reasons',
  transition: 'slideleft',
  zoom: 0.04,
  captionsOn: ['beat'],
  captionWords: 9,

  frame(ctx) {
    if (ctx.kind === 'hook') return hook(ctx);
    if (ctx.kind === 'cta') return endCard(ctx);
    const image = coverImage(ctx.image, 48, 140, WIDTH - 96, 1040, 40);
    const number = String(ctx.index + 1).padStart(2, '0');
    let body = `<rect width="${WIDTH}" height="${HEIGHT}" fill="${PAPER}"/>${image.body}`;
    body += `<rect x="48" y="140" width="${WIDTH - 96}" height="1040" rx="40" fill="none" stroke="${INK}" stroke-opacity="0.08" stroke-width="2"/>`;
    body += textBlock([number], {
      x: 64,
      y: 1470,
      fontSize: 250,
      lineHeight: 0,
      family: 'Anton',
      fill: ctx.brand.accent,
    });
    body += `<rect x="330" y="1290" width="140" height="8" rx="4" fill="${INK}"/>`;
    body += textBlock([`REASON ${ctx.index + 1} OF ${ctx.beatCount}`], {
      x: 330,
      y: 1360,
      fontSize: 34,
      lineHeight: 0,
      family: 'Inter',
      weight: 800,
      fill: INK,
      letterSpacing: 4,
    });
    body += textBlock([ctx.product.title], {
      x: 330,
      y: 1412,
      fontSize: 34,
      lineHeight: 0,
      family: 'Inter',
      weight: 400,
      fill: INK,
      extra: 'fill-opacity="0.6"',
    });
    body += textBlock([ctx.brand.name.toUpperCase()], {
      x: 72,
      y: 96,
      fontSize: 28,
      lineHeight: 0,
      family: 'Inter',
      weight: 800,
      fill: INK,
      letterSpacing: 6,
    });
    return svgDoc(body, image.defs);
  },

  caption(text): CaptionOverlay {
    const fit = fitText(text, {
      maxWidth: 930,
      maxLines: 3,
      maxSize: 64,
      minSize: 46,
      face: 'inter-extrabold',
    });
    const lineHeight = fit.fontSize * 1.15;
    const body = textBlock(fit.lines, {
      x: 72,
      y: fit.fontSize + 10,
      fontSize: fit.fontSize,
      lineHeight,
      family: 'Inter',
      weight: 800,
      fill: INK,
    });
    return { svg: svgDoc(body, '', 300), y: 1500 };
  },
};

function hook(ctx: FrameContext): string {
  const image = coverImage(ctx.image, 200, 1020, 680, 760, 40);
  const fit = fitText(ctx.text, {
    maxWidth: 930,
    maxLines: 5,
    maxSize: 112,
    minSize: 70,
    face: 'inter-extrabold',
  });
  let body = `<rect width="${WIDTH}" height="${HEIGHT}" fill="${ctx.brand.accent}"/>`;
  body += textBlock(['3'], {
    x: 1100,
    y: 1080,
    fontSize: 1100,
    lineHeight: 0,
    family: 'Anton',
    fill: '#ffffff',
    anchor: 'end',
    extra: 'fill-opacity="0.1"',
  });
  body += textBlock([ctx.brand.name.toUpperCase()], {
    x: 72,
    y: 190,
    fontSize: 30,
    lineHeight: 0,
    family: 'Inter',
    weight: 800,
    fill: '#ffffff',
    letterSpacing: 6,
  });
  body += textBlock(fit.lines, {
    x: 72,
    y: 330,
    fontSize: fit.fontSize,
    lineHeight: fit.fontSize * 1.08,
    family: 'Inter',
    weight: 800,
    fill: '#ffffff',
  });
  body += `<rect x="200" y="1020" width="680" height="760" rx="40" fill="#000" filter="url(#shadow)"/>${image.body}`;
  return svgDoc(body, `${image.defs}${SHADOW_FILTER}`);
}

function endCard(ctx: FrameContext): string {
  const image = coverImage(ctx.image, 270, 240, 540, 640, 36);
  const title = fitText(ctx.product.title, {
    maxWidth: 900,
    maxLines: 2,
    maxSize: 80,
    minSize: 54,
    face: 'inter-extrabold',
  });
  let body = `<rect width="${WIDTH}" height="${HEIGHT}" fill="${INK}"/>${image.body}`;
  body += textBlock(title.lines, {
    x: WIDTH / 2,
    y: 1030,
    fontSize: title.fontSize,
    lineHeight: title.fontSize * 1.1,
    family: 'Inter',
    weight: 800,
    fill: '#ffffff',
    anchor: 'middle',
  });
  const priceY = 1030 + (title.lines.length - 1) * title.fontSize * 1.1 + 230;
  body += textBlock([ctx.product.price], {
    x: WIDTH / 2,
    y: priceY,
    fontSize: 180,
    lineHeight: 0,
    family: 'Anton',
    fill: ctx.brand.accent,
    anchor: 'middle',
  });
  if (ctx.product.discount) {
    body += textBlock([ctx.product.discount.toUpperCase()], {
      x: WIDTH / 2,
      y: priceY + 80,
      fontSize: 40,
      lineHeight: 0,
      family: 'Inter',
      weight: 800,
      fill: '#ffffff',
      anchor: 'middle',
      letterSpacing: 4,
    });
  }
  body += `<rect x="170" y="1640" width="740" height="124" rx="20" fill="#ffffff"/>`;
  body += textBlock([ctx.text], {
    x: WIDTH / 2,
    y: 1717,
    fontSize: 44,
    lineHeight: 0,
    family: 'Inter',
    weight: 800,
    fill: INK,
    anchor: 'middle',
  });
  return svgDoc(body, image.defs);
}
