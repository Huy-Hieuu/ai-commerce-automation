import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { ffmpeg, RENDER_THREADS, run } from './ffmpeg.ts';
import type { burnCaptions, renderDraft } from './render-video.ts';
import type { FrameContext } from './template.ts';
import { escapeXml, fitText } from './text-layout.ts';

const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('hyperframes/package.json')), 'bin/hyperframes.mjs');
const fonts = new URL('../fonts/', import.meta.url);

/** All runtime assets are local: no CDN, cloud render, model call, or account. */
async function prepare(dir: string) {
  await mkdir(join(dir, 'assets'), { recursive: true });
  await mkdir(join(dir, 'compositions'), { recursive: true });
  await copyFile(require.resolve('gsap/dist/gsap.min.js'), join(dir, 'assets/gsap.min.js'));
  await copyFile(new URL('Inter-ExtraBold.ttf', fonts), join(dir, 'assets/bold.ttf'));
  await copyFile(new URL('InstrumentSerif-Regular.ttf', fonts), join(dir, 'assets/serif.ttf'));
}

export async function renderComposition(dir: string, output: string, signal?: AbortSignal) {
  return run(
    process.execPath,
    [
      cli,
      'render',
      dir,
      '--output',
      output,
      '--fps',
      '30',
      '--quality',
      'standard',
      '--crf',
      '22',
      '--workers',
      '1',
      '--no-browser-gpu',
      '--experimental-fast-capture=false',
      '--json',
    ],
    signal,
    { env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' } },
  );
}

const baseCss = `
@font-face{font-family:ACA;src:url('assets/bold.ttf');font-weight:800}
@font-face{font-family:ACASerif;src:url('assets/serif.ttf')}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
body{font-family:ACA,sans-serif}#root{position:absolute;inset:0}
`;

function documentHtml(duration: number, body: string, script = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Product film</title>
<style>${baseCss}</style><script src="assets/gsap.min.js"></script></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="1080" data-height="1920" data-fps="30">${body}</div>
<script>window.__timelines=window.__timelines||{};${script}window.__timelines.main=gsap.timeline({paused:true});</script></body></html>`;
}

/** Full-frame social layout: centred product hero, lower-third captions, persistent offer and CTA. */
export function productScene(
  frame: FrameContext,
  id: string,
  duration: number,
  template: string,
  image: string,
) {
  const dark = template === 'three-reasons';
  const casual = template === 'ugc-captions';
  const bg = dark ? '#161f24' : casual ? '#e4eee9' : '#f4efe7';
  const ink = dark ? '#f5f0e8' : '#162721';
  const title = fitText(frame.product.title, {
    maxWidth: 888,
    maxLines: 2,
    maxSize: 90,
    minSize: 56,
    face: 'inter-extrabold',
  });
  const label =
    frame.kind === 'hook'
      ? 'THE EVERYDAY EDIT'
      : frame.kind === 'cta'
        ? 'MAKE IT YOURS'
        : `0${frame.index + 1} / ${String(frame.beatCount).padStart(2, '0')}  ·  THE DETAILS`;
  return `<template><style>${baseCss}
#root{background:${bg};color:${ink}}
.brand{position:absolute;left:96px;top:110px;width:888px;font-size:32px;letter-spacing:3px;line-height:1.2}
.label{position:absolute;left:96px;top:173px;font-size:28px;letter-spacing:3px;color:${dark ? '#c9dace' : '#425b4c'}}
.title{position:absolute;left:96px;top:226px;width:888px;margin:0;font-size:${title.fontSize}px;line-height:1.05;${template === 'spotlight' ? 'font-family:ACASerif,serif;font-weight:400' : ''}}
.hero{position:absolute;left:130px;top:445px;width:820px;height:860px;border-radius:${casual ? 58 : 30}px;overflow:hidden;background:#e4dfd7;box-shadow:0 24px 48px #0002}
.hero img{width:100%;height:100%;object-fit:cover}
.offer{position:absolute;left:96px;top:1590px;width:888px;height:110px;display:flex;align-items:center;justify-content:space-between;gap:30px}
.price{font-size:110px;line-height:1;color:${ink}}
.discount{max-width:420px;font-size:34px;line-height:1.2;text-align:right;color:${ink}}
.cta{position:absolute;left:96px;top:1745px;width:888px;height:100px;border-radius:50px;background:${dark ? '#f5f0e8' : '#162721'};color:${dark ? '#162721' : '#ffffff'};display:flex;align-items:center;justify-content:space-between;padding:0 40px;font-size:44px;line-height:1}
.rule{position:absolute;left:96px;top:82px;width:888px;height:5px;background:${frame.brand.accent}}
.decor{position:absolute;inset:0;background:linear-gradient(180deg,transparent 65%,${frame.brand.accent}20)}
</style><div id="root" data-composition-id="${id}" data-width="1080" data-height="1920" data-duration="${duration}">
<div class="decor" data-layout-ignore></div><div class="rule"></div>
<div class="brand">${escapeXml(frame.brand.name.toUpperCase())} <span style="font-size:28px">· #ad</span></div>
<div class="label">${label}</div><h1 class="title">${escapeXml(frame.product.title)}</h1>
<div class="hero" data-layout-allow-overflow><img id="${id}-image" src="${image}" alt="${escapeXml(frame.product.title)}"></div>
<div class="offer"><div class="price">${escapeXml(frame.product.price)}</div><div class="discount">${escapeXml(frame.product.discount ?? '')}</div></div>
<div class="cta"><span>Shop the collection</span><span aria-hidden="true">↗</span></div>
</div><script>
var tl=gsap.timeline({paused:true});
// Registry soft-blur-in arrival and cta-lockup action/button reveal, without blur or looping drift.
tl.fromTo('.hero',{y:20,opacity:.75},{y:0,opacity:1,duration:.5,ease:'power3.out'},0);
tl.fromTo('#${id}-image',{scale:1.02,y:10},{scale:1.10,y:-10,duration:${duration},ease:'sine.inOut'},0);
tl.fromTo('.label',{opacity:.5},{opacity:1,duration:.35,ease:'none'},0);
tl.fromTo('.offer',{opacity:.5,y:18},{opacity:1,y:0,duration:.5,ease:'power3.out'},.1);
tl.fromTo('.cta',{scale:.94,y:14,opacity:1},{scale:1,y:0,opacity:1,duration:.6,ease:'back.out(1.7)'},.3);
window.__timelines=window.__timelines||{};window.__timelines['${id}']=tl;
</script></template>`;
}

export async function renderHyperframesDraft(input: Parameters<typeof renderDraft>[0]) {
  const started = performance.now();
  const dir = join(input.workDir, 'hyperframes-draft');
  await prepare(dir);
  const scenes: string[] = [];
  for (const [i, frame] of input.frames.entries()) {
    const segment = input.timeline.segments[i]!;
    const duration = segment.endSec - segment.startSec;
    const id = `scene-${i}`;
    await writeFile(join(dir, `assets/shot-${i}.png`), Buffer.from(frame.image.split(',')[1]!, 'base64'));
    await writeFile(
      join(dir, `compositions/${id}.html`),
      productScene(frame, id, duration, input.template.id, `assets/shot-${i}.png`),
    );
    scenes.push(
      `<div id="${id}" class="clip" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${segment.startSec}" data-duration="${duration}" data-track-index="0" data-track-kind="graphics" data-width="1080" data-height="1920"></div>`,
    );
  }
  await writeFile(join(dir, 'index.html'), documentHtml(input.timeline.totalSec, scenes.join('\n')));
  const silent = join(input.workDir, 'picture.mp4');
  await renderComposition(dir, silent, input.signal);
  const output = join(input.workDir, 'draft.mp4');
  await mixAudio(input, silent, output);
  const thumbnail = join(input.workDir, 'thumbnail.png');
  await ffmpeg(['-ss', '0.8', '-i', output, '-frames:v', '1', thumbnail], input.signal);
  const wallSeconds = (performance.now() - started) / 1000;
  return {
    path: output,
    framePaths: [thumbnail],
    renderer: 'hyperframes' as const,
    wallSeconds,
    cpuSeconds: wallSeconds * RENDER_THREADS,
  };
}

async function mixAudio(input: Parameters<typeof renderDraft>[0], picture: string, output: string) {
  const args = ['-i', picture];
  const filters: string[] = [];
  const labels: string[] = [];
  for (const [i, voice] of input.voices.entries()) {
    const file = join(input.workDir, `voice-${i}.${voice.format}`);
    await writeFile(file, voice.audio);
    args.push('-i', file);
    const delay = Math.round((input.timeline.segments[i]!.startSec + 0.12) * 1000);
    filters.push(`[${i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${delay}:all=1[a${i}]`);
    labels.push(`[a${i}]`);
  }
  if (input.music) {
    args.push('-stream_loop', '-1', '-i', input.music);
    filters.push(
      `[${input.voices.length + 1}:a]atrim=0:${input.timeline.totalSec},afade=t=in:d=0.6,afade=t=out:st=${input.timeline.totalSec - 1}:d=1,volume=.55[music]`,
    );
    labels.push('[music]');
  }
  filters.push(
    `${labels.join('')}amix=inputs=${labels.length}:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aformat=channel_layouts=stereo,aresample=48000,apad,atrim=0:${input.timeline.totalSec}[out]`,
  );
  await ffmpeg(
    [
      ...args,
      '-filter_complex',
      filters.join(';'),
      '-map',
      '0:v',
      '-map',
      '[out]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-t',
      String(input.timeline.totalSec),
      '-movflags',
      '+faststart',
      output,
    ],
    input.signal,
  );
}

/** Registry Pill Karaoke adapted to the existing cue contract, with higher inactive contrast. */
export function captionScene(cues: Parameters<typeof burnCaptions>[0]['cues'], duration: number) {
  const groups = cues
    .map((cue, i) => {
      const words = cue.text.split(/\s+/).filter(Boolean);
      const fit = fitText(cue.text, {
        maxWidth: 800,
        maxLines: 2,
        maxSize: 64,
        minSize: 44,
        face: 'inter-extrabold',
      });
      return `<div id="cue-${i}" class="clip caption-group" data-start="${cue.startSec}" data-duration="${cue.endSec - cue.startSec}" data-track-index="1"><div class="caption-pill" style="font-size:${fit.fontSize}px">${words.map((word, w) => `<span id="word-${i}-${w}" class="caption-word">${escapeXml(word)}</span>`).join(' ')}</div></div>`;
    })
    .join('\n');
  const tweens = cues
    .map((cue, i) => {
      const words = cue.text.split(/\s+/).filter(Boolean);
      return (
        `tl.fromTo('#cue-${i} .caption-pill',{y:10,scale:.98},{y:0,scale:1,duration:.18,ease:'power3.out'},${cue.startSec});\n` +
        words
          .map(
            (_, w) =>
              `tl.to('#word-${i}-${w}',{color:'#ffffff',duration:.1,ease:'none'},${cue.startSec + (w * (cue.endSec - cue.startSec)) / words.length});`,
          )
          .join('\n')
      );
    })
    .join('\n');
  return `<template><style>${baseCss}
.caption-group{position:absolute;left:96px;top:1355px;width:888px;height:190px;display:flex;align-items:center;justify-content:center}
.caption-pill{max-width:888px;padding:24px 32px;border-radius:28px;background:#162721;text-align:center;line-height:1.18;color:#c1cec6}
.caption-word{display:inline-block}
</style><div id="root" data-composition-id="captions" data-width="1080" data-height="1920" data-duration="${duration}">${groups}</div>
<script>var tl=gsap.timeline({paused:true});${tweens}window.__timelines=window.__timelines||{};window.__timelines.captions=tl;</script></template>`;
}

export async function renderHyperframesCaptions(input: Parameters<typeof burnCaptions>[0]) {
  const started = performance.now();
  const dir = join(input.workDir, 'hyperframes-captions');
  await prepare(dir);
  await copyFile(input.draft, join(dir, 'assets/draft.mp4'));
  // The draft can contain a short uncaptained tail. Probe rather than truncating to the last cue.
  const { stdout } = await run(
    process.env.FFPROBE_PATH ?? 'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', input.draft],
    input.signal,
  );
  const duration = Number(stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid draft duration');
  await writeFile(join(dir, 'compositions/captions.html'), captionScene(input.cues, duration));
  await writeFile(
    join(dir, 'index.html'),
    documentHtml(
      duration,
      `<video id="draft" class="clip" src="assets/draft.mp4" data-start="0" data-duration="${duration}" data-track-index="0" muted playsinline style="position:absolute;inset:0;width:1080px;height:1920px"></video>
<div id="captions" class="clip" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${duration}" data-track-index="1" data-track-kind="captions" data-width="1080" data-height="1920"></div>`,
    ),
  );
  const silent = join(input.workDir, 'captioned.mp4');
  await renderComposition(dir, silent, input.signal);
  const output = join(input.workDir, 'final.mp4');
  await ffmpeg(
    [
      '-i',
      silent,
      '-i',
      input.draft,
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      output,
    ],
    input.signal,
  );
  const wallSeconds = (performance.now() - started) / 1000;
  return {
    path: output,
    renderer: 'hyperframes' as const,
    wallSeconds,
    cpuSeconds: wallSeconds * RENDER_THREADS,
  };
}
