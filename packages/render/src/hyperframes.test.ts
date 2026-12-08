import { describe, expect, it } from 'vitest';
import { captionScene, productScene } from './hyperframes.ts';
import { selectedRenderer } from './render-video.ts';
import type { FrameContext } from './template.ts';

const frame: FrameContext = {
  kind: 'cta',
  index: 0,
  beatCount: 3,
  text: 'Shop the edit',
  visual: 'product',
  image: 'data:image/png;base64,AA==',
  brand: { name: 'A & B', accent: '#336655', handle: '@demo' },
  product: { title: '<script>Demo</script>', price: '$24.00', discount: 'Save 20%' },
  angle: 'Everyday',
};

describe('local HyperFrames compositions', () => {
  it('escapes product input and includes the real price and disclosure on every scene', () => {
    const html = productScene(frame, 'scene-0', 4, 'spotlight', 'assets/shot-0.png');
    expect(html).toContain('&lt;script&gt;Demo&lt;/script&gt;');
    expect(html).toContain('A &amp; B');
    expect(html).toContain('$24.00');
    expect(html).toContain('#ad');
    expect(productScene({ ...frame, kind: 'hook' }, 'hook', 4, 'spotlight', 'assets/shot.png')).toContain(
      '$24.00',
    );
    expect(html).toContain('Shop the collection');
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).toContain("window.__timelines['scene-0']=tl");
  });

  it('keeps every cue within its supplied window, including hook and CTA', () => {
    const html = captionScene(
      [
        { kind: 'hook', text: 'Your daily edit', startSec: 0, endSec: 2 },
        { kind: 'cta', text: 'Shop & save', startSec: 3, endSec: 5 },
      ],
      5.2,
    );
    expect(html).toContain('data-start="0" data-duration="2"');
    expect(html).toContain('data-start="3" data-duration="2"');
    expect(html).toContain('Shop');
    expect(html).toContain('&amp;');
    expect(html).toContain("'#word-1-2'");
    expect(html).toContain('top:1355px');
    expect(html).not.toContain('setTimeout');
  });

  it('makes fallback selection explicit and rejects a misspelled engine', () => {
    expect(selectedRenderer('hyperframes')).toBe('hyperframes');
    expect(selectedRenderer('svg')).toBe('svg');
    expect(() => selectedRenderer('hypeframes')).toThrow('Unknown VIDEO_RENDERER');
  });
});
