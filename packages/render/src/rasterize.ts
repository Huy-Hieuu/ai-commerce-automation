import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const FONT_DIR = fileURLToPath(new URL('../fonts', import.meta.url));
const FONT_FILES = readdirSync(FONT_DIR)
  .filter((file) => file.endsWith('.ttf'))
  .map((file) => `${FONT_DIR}/${file}`);

/** Rasterises SVG with only the bundled fonts, so output does not depend on the host. */
export function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Inter' },
  });
  return Buffer.from(resvg.render().asPng());
}

export function pngDataUri(png: Buffer): string {
  return `data:image/png;base64,${png.toString('base64')}`;
}
