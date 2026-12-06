import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '../styles/index.css';
import './showcase.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import n8nRun from '../../../../docs/images/n8n.png';
import { fileUrl, type ItemSummary } from '../api.ts';
import { count, LANES, money, percent } from '../format.ts';
import { useItems, useSummary } from '../queries.ts';
import { Mark } from '../Shell.tsx';
import { type Shot, SLIDES, type Slide, type Theme } from './slides.tsx';

/**
 * Posters for the README and the portfolio. Each one is this page at 1600x900 with `?slide=<id>`:
 * the console runs for real inside the frames, against whatever the API is serving.
 * The page sets `data-ready` on <html> once every frame has loaded and settled, which is the cue to capture.
 */

const SETTLE_MS = 1_600;

function ready(): void {
  document.fonts.ready.then(() =>
    setTimeout(() => {
      document.documentElement.dataset.ready = 'true';
    }, 400),
  );
}

const applyTheme = (theme: Theme) => localStorage.setItem('theme', theme);

function Live({
  shot,
  width,
  height,
  scale,
  onSettled,
}: {
  shot: Shot;
  width: number;
  height: number;
  scale: number;
  onSettled: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <div className="live" style={{ width: width * scale, height: height * scale }}>
      <iframe
        ref={frame}
        title={shot.path}
        src={shot.path}
        width={width}
        height={height}
        style={{ transform: `scale(${scale})` }}
        onLoad={() =>
          setTimeout(() => {
            const doc = frame.current?.contentDocument;
            if (doc) shot.prepare?.(doc);
            setTimeout(onSettled, SETTLE_MS);
          }, SETTLE_MS)
        }
      />
    </div>
  );
}

/**
 * Frames load one after another: the console reads its theme from storage on boot,
 * so each frame's theme is written just before that frame mounts.
 */
function useSequence(slide: Slide): [shown: number, next: () => void] {
  const [shown, setShown] = useState(1);
  const next = () => {
    const upcoming = slide.shots[shown];
    if (upcoming) applyTheme(upcoming.theme ?? slide.theme);
    else ready();
    setShown(shown + 1);
  };
  return [shown, next];
}

function Copy({ slide }: { slide: Slide }) {
  const [number, label] = slide.eyebrow;
  return (
    <div className="poster-copy">
      <p className="poster-eyebrow">
        {number ? <b>{number}</b> : null}
        {label}
      </p>
      <h1>{slide.title}</h1>
      <p className="poster-sub">{slide.sub}</p>
    </div>
  );
}

function Brand() {
  return (
    <p className="poster-brand">
      <Mark />
      Content engine
    </p>
  );
}

function Chrome({ path, children }: { path: string; children: ReactNode }) {
  return (
    <div className="window">
      <div className="window-bar">
        <i />
        <i />
        <i />
        <span>content-engine.local{path === '/' ? '' : path}</span>
      </div>
      {children}
    </div>
  );
}

function WindowPoster({ slide }: { slide: Slide }) {
  const [shown, next] = useSequence(slide);
  const shot = slide.shots[0];
  return (
    <>
      <Brand />
      <Copy slide={slide} />
      {shot && shown > 0 ? (
        <Chrome path={shot.path}>
          <Live shot={shot} width={1338} height={760} scale={1.1} onSettled={next} />
        </Chrome>
      ) : null}
    </>
  );
}

function SplitPoster({ slide }: { slide: Slide }) {
  const [shown, next] = useSequence(slide);
  return (
    <>
      <Brand />
      <Copy slide={slide} />
      <Chrome path={slide.shots[0]?.path ?? '/'}>
        <div className="split">
          {slide.shots.slice(0, shown).map((shot) => (
            <Live key={shot.theme} shot={shot} width={1338} height={760} scale={1.1} onSettled={next} />
          ))}
        </div>
      </Chrome>
    </>
  );
}

function PhonesPoster({ slide }: { slide: Slide }) {
  const [shown, next] = useSequence(slide);
  return (
    <>
      <Brand />
      <Copy slide={slide} />
      <div className="phones">
        {slide.shots.map((shot, i) => (
          <div className="phone" key={shot.path}>
            {i < shown ? <Live shot={shot} width={390} height={844} scale={0.8} onSettled={next} /> : null}
          </div>
        ))}
      </div>
    </>
  );
}

function PicturePoster({ slide }: { slide: Slide }) {
  useEffect(ready, []);
  return (
    <>
      <Brand />
      <Copy slide={slide} />
      <div className="window window-picture">
        <div className="window-bar">
          <i />
          <i />
          <i />
          <span>n8n.local/workflow/review-notifications/executions</span>
        </div>
        <div className="picture">
          <img src={n8nRun} alt="" />
        </div>
      </div>
    </>
  );
}

const PIPELINE = LANES.filter((lane) => lane.id !== 'scheduled');
const HERO_FRAMES = 5;

/** Rendered frames only, one per product, alternating templates: range rather than five takes of one video. */
function heroFrames(items: ItemSummary[]): ItemSummary[] {
  const byTemplate = new Map<string, ItemSummary[]>();
  for (const item of items) {
    if (!item.videoKey || !item.thumbnailKey) continue;
    const queue = byTemplate.get(item.templateId);
    if (queue) queue.push(item);
    else byTemplate.set(item.templateId, [item]);
  }
  const picked = new Map<string, ItemSummary>();
  for (let round = 0; round < HERO_FRAMES && picked.size < HERO_FRAMES; round++) {
    for (const queue of byTemplate.values()) {
      const next = queue.find((item) => !picked.has(item.productId));
      if (next && picked.size < HERO_FRAMES) picked.set(next.productId, next);
    }
  }
  return [...picked.values()];
}

function CoverPoster({ slide }: { slide: Slide }) {
  const summary = useSummary();
  const waiting = useItems({ state: 'review', limit: 200 }, false);
  const published = useItems({ state: 'published', limit: 200 }, false);
  const s = summary.data;
  const frames = heroFrames([...(waiting.data ?? []), ...(published.data ?? [])]);
  const loaded = Boolean(s) && frames.length > 0;
  useEffect(() => {
    if (loaded) setTimeout(ready, SETTLE_MS);
  }, [loaded]);

  return (
    <>
      <Brand />
      <Copy slide={slide} />
      <dl className="cover-stats">
        <div>
          <dd>{s ? count(s.items.total) : '-'}</dd>
          <dt>videos through the pipeline</dt>
        </div>
        <div>
          <dd>{money(s?.cost.perApprovedUsd ?? null, 2)}</dd>
          <dt>per approved video</dt>
        </div>
        <div>
          <dd>{percent(s?.quality.approvalRate)}</dd>
          <dt>approved by a person</dt>
        </div>
      </dl>
      <ul className="fan" aria-hidden="true">
        {frames.map((item) => (
          <li key={item.id}>
            <img src={fileUrl(item.thumbnailKey ?? '')} alt="" />
          </li>
        ))}
      </ul>
      <ol className="pipeline">
        {PIPELINE.map((lane) => (
          <li key={lane.id} data-tone={lane.tone}>
            <i />
            {lane.label}
          </li>
        ))}
      </ol>
    </>
  );
}

const POSTERS = {
  cover: CoverPoster,
  window: WindowPoster,
  split: SplitPoster,
  phones: PhonesPoster,
  picture: PicturePoster,
};

function Index() {
  return (
    <ul className="poster-index">
      {SLIDES.map((slide) => (
        <li key={slide.id}>
          <a href={`?slide=${slide.id}`}>{slide.id}</a>
        </li>
      ))}
    </ul>
  );
}

const slide = SLIDES.find((s) => s.id === new URLSearchParams(location.search).get('slide'));
const root = createRoot(document.getElementById('root') as HTMLElement);

if (slide) {
  document.documentElement.dataset.theme = slide.theme;
  applyTheme(slide.shots[0]?.theme ?? slide.theme);
  const Poster = POSTERS[slide.layout];
  root.render(
    <QueryClientProvider client={new QueryClient()}>
      <main className="poster" data-layout={slide.layout}>
        <Poster slide={slide} />
      </main>
    </QueryClientProvider>,
  );
} else {
  root.render(<Index />);
}
