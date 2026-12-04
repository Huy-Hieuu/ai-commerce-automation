import { unitHash } from '@aca/core';

/**
 * Procedural studio-style product illustrations for the demo catalog. They are generated
 * in-repo (owned, no third-party rights) and stand in for brand-supplied photography.
 */
export const PRODUCT_SHAPES = [
  'shirt',
  'dress',
  'trousers',
  'cardigan',
  'tote',
  'serum',
  'tube',
  'jar',
  'lamp',
  'pourover',
  'earbuds',
  'vacuum',
] as const;
export type ProductShape = (typeof PRODUCT_SHAPES)[number];

export type ShotKind = 'hero' | 'detail' | 'lifestyle';

export interface ArtSpec {
  shape: ProductShape;
  /** Product colour. */
  color: string;
  /** Backdrop colours, light to dark. */
  backdrop: [string, string];
  seed: string;
}

/** Shapes drawn in a 600 x 800 box. `body` gets the product fill; `detail` is drawn on top as line work. */
const SHAPES: Record<ProductShape, { body: string; detail: string }> = {
  shirt: {
    body: 'M150,150 L245,105 Q300,150 355,105 L450,150 L565,280 L500,340 L450,295 L452,730 Q300,750 148,730 L150,295 L100,340 L35,280 Z',
    detail:
      'M245,105 L300,200 L355,105 M300,200 L300,735 M190,330 L260,330 L260,410 L190,410 Z M300,270 m-7,0 a7,7 0 1,0 14,0 a7,7 0 1,0 -14,0 M300,380 m-7,0 a7,7 0 1,0 14,0 a7,7 0 1,0 -14,0 M300,490 m-7,0 a7,7 0 1,0 14,0 a7,7 0 1,0 -14,0 M300,600 m-7,0 a7,7 0 1,0 14,0 a7,7 0 1,0 -14,0',
  },
  dress: {
    body: 'M235,70 L250,245 Q300,268 350,245 L365,70 L372,72 L362,250 L372,340 Q335,430 385,560 L480,770 Q300,805 120,770 L215,560 Q265,430 228,340 L238,250 L228,72 Z',
    detail: 'M250,245 Q300,300 350,245 M228,340 Q300,370 372,340 M300,370 L300,790 M215,560 Q300,580 385,560',
  },
  trousers: {
    body: 'M165,80 L435,80 L448,170 L530,770 L360,770 L300,270 L240,770 L70,770 L152,170 Z',
    detail:
      'M165,135 L435,135 M300,135 L300,270 M200,170 Q220,230 260,240 M400,170 Q380,230 340,240 M152,170 L448,170',
  },
  cardigan: {
    body: 'M140,160 L250,110 L300,330 L350,110 L460,160 L570,330 L520,700 L465,690 L455,360 L452,740 Q300,760 148,740 L145,360 L135,690 L80,700 L30,330 Z',
    detail:
      'M250,110 L300,330 L350,110 M300,330 L300,750 M148,700 L452,700 M150,715 L450,715 M300,400 m-8,0 a8,8 0 1,0 16,0 a8,8 0 1,0 -16,0 M300,500 m-8,0 a8,8 0 1,0 16,0 a8,8 0 1,0 -16,0 M300,600 m-8,0 a8,8 0 1,0 16,0 a8,8 0 1,0 -16,0',
  },
  tote: {
    body: 'M110,270 L490,270 L535,745 Q300,775 65,745 Z',
    detail:
      'M200,270 Q200,90 300,90 Q400,90 400,270 M225,270 Q225,120 300,120 Q375,120 375,270 M110,330 L490,330 M260,330 L260,420 L340,420 L340,330',
  },
  serum: {
    body: 'M300,70 m-52,0 a52,72 0 1,0 104,0 a52,72 0 1,0 -104,0 M238,150 L362,150 L362,290 L238,290 Z M185,290 L415,290 Q440,290 440,330 L440,720 Q440,760 400,760 L200,760 Q160,760 160,720 L160,330 Q160,290 185,290 Z',
    detail: 'M195,430 L405,430 L405,620 L195,620 Z M238,190 L362,190 M220,470 L380,470 M220,510 L340,510',
  },
  tube: {
    body: 'M200,80 L400,80 L430,620 Q300,660 170,620 Z M225,640 L375,640 L375,770 Q375,785 360,785 L240,785 Q225,785 225,770 Z',
    detail: 'M200,80 L400,80 M195,110 L405,110 M215,300 L385,300 L380,480 L220,480 Z M240,340 L360,340',
  },
  jar: {
    body: 'M160,300 L440,300 Q460,300 460,320 L460,380 L140,380 L140,320 Q140,300 160,300 Z M150,380 L450,380 L450,640 Q450,700 390,700 L210,700 Q150,700 150,640 Z',
    detail: 'M140,380 L460,380 M200,470 L400,470 L400,600 L200,600 Z M230,510 L370,510 M230,550 L330,550',
  },
  lamp: {
    body: 'M300,330 m-230,0 a230,230 0 1,0 460,0 a230,230 0 1,0 -460,0 M285,560 L315,560 L315,650 L285,650 Z M170,650 L430,650 Q450,650 450,670 L450,710 L150,710 L150,670 Q150,650 170,650 Z',
    detail:
      'M300,330 m-170,0 a170,170 0 1,0 340,0 a170,170 0 1,0 -340,0 M300,330 m-110,0 a110,110 0 1,0 220,0 a110,110 0 1,0 -220,0',
  },
  pourover: {
    body: 'M170,170 L430,170 L345,370 L255,370 Z M230,390 L370,390 Q490,560 425,735 L175,735 Q110,560 230,390 Z',
    detail:
      'M170,170 L430,170 M200,215 L400,215 M255,370 L345,370 M150,560 L450,560 M425,470 Q520,480 470,600',
  },
  earbuds: {
    body: 'M300,300 m-150,0 a150,150 0 0,1 300,0 L450,560 a150,150 0 0,1 -300,0 Z M120,150 m-45,0 a45,55 0 1,0 90,0 a45,55 0 1,0 -90,0 M480,150 m-45,0 a45,55 0 1,0 90,0 a45,55 0 1,0 -90,0',
    detail: 'M150,400 L450,400 M290,470 L310,470 M120,205 L120,290 M480,205 L480,290',
  },
  vacuum: {
    body: 'M260,70 L340,70 Q370,70 370,100 L370,200 L230,200 L230,100 Q230,70 260,70 Z M285,200 L315,200 L315,450 L285,450 Z M300,520 m-90,0 a90,75 0 1,0 180,0 a90,75 0 1,0 -180,0 M285,590 L315,590 L315,660 L285,660 Z M150,660 L450,660 Q475,660 475,685 L475,720 L125,720 L125,685 Q125,660 150,660 Z',
    detail: 'M255,100 L345,100 L345,170 L255,170 Z M240,520 L360,520 M150,690 L450,690',
  },
};

export function productArt(spec: ArtSpec, shot: ShotKind, width = 1080, height = 1920): string {
  const r = (i: number) => unitHash(`${spec.seed}:${shot}:${i}`);
  const shape = SHAPES[spec.shape];
  const [light, dark] = spec.backdrop;
  const scale = (width / 1080) * (shot === 'detail' ? 2.6 : shot === 'lifestyle' ? 1.05 : 1.35);
  const cx = shot === 'lifestyle' ? width * (0.42 + r(1) * 0.16) : width / 2;
  const cy = shot === 'detail' ? height * 0.5 : height * 0.5;
  const tx = cx - 300 * scale;
  const ty = cy - 400 * scale + (shot === 'detail' ? 260 * (width / 1080) * (r(2) - 0.5) : 0);

  const backdrop =
    shot === 'lifestyle'
      ? `<rect width="${width}" height="${height}" fill="url(#bg)"/>
         <path d="M0,${height * 0.68} L${width},${height * 0.62} L${width},${height} L0,${height} Z" fill="${dark}" opacity="0.35"/>
         <g opacity="0.18" fill="#ffffff">${Array.from({ length: 4 }, (_, i) => `<polygon points="${120 + i * 210},0 ${230 + i * 210},0 ${30 + i * 210 + 400},${height * 0.7} ${i * 210 + 320},${height * 0.7}"/>`).join('')}</g>
         <circle cx="${width * 0.82}" cy="${height * 0.22}" r="${width * 0.2}" fill="#ffffff" opacity="0.25"/>
         <ellipse cx="${width * 0.18}" cy="${height * 0.8}" rx="140" ry="40" fill="${dark}" opacity="0.4"/>
         <rect x="${width * 0.12}" y="${height * 0.6}" width="120" height="${height * 0.2}" rx="60" fill="${spec.color}" opacity="0.45"/>`
      : `<rect width="${width}" height="${height}" fill="url(#bg)"/>
         <path d="M${width * 0.14},${height} L${width * 0.14},${height * 0.36} A${width * 0.36},${width * 0.36} 0 0,1 ${width * 0.86},${height * 0.36} L${width * 0.86},${height} Z" fill="#ffffff" opacity="0.28"/>
         <rect y="${height * 0.74}" width="${width}" height="${height * 0.26}" fill="${dark}" opacity="0.22"/>`;

  const shadow =
    shot === 'detail'
      ? ''
      : `<ellipse cx="${cx}" cy="${ty + 790 * scale}" rx="${260 * scale}" ry="${34 * scale}" fill="#000" opacity="0.22" filter="url(#soft)"/>`;

  const texture =
    shot === 'detail'
      ? `<g clip-path="url(#shapeClip)" opacity="0.16" stroke="#000" stroke-width="2">${Array.from({ length: 60 }, (_, i) => `<line x1="${i * 22}" y1="0" x2="${i * 22 - 400}" y2="${height}"/>`).join('')}</g>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <linearGradient id="fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.28"/></linearGradient>
    <filter id="soft" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="18"/></filter>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000" flood-opacity="0.25"/></filter>
    <clipPath id="shapeClip"><path transform="translate(${tx},${ty}) scale(${scale})" d="${shape.body}"/></clipPath>
  </defs>
  ${backdrop}
  ${shadow}
  <g transform="translate(${tx},${ty}) scale(${scale})">
    <path d="${shape.body}" fill="${spec.color}" filter="url(#drop)" fill-rule="nonzero"/>
    <path d="${shape.body}" fill="url(#fill)"/>
    <path d="${shape.detail}" fill="none" stroke="#000" stroke-opacity="0.28" stroke-width="${4 / Math.sqrt(scale)}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  ${texture}
</svg>`;
}
