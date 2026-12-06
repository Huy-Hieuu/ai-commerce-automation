import type { ReactNode } from 'react';

export type Theme = 'light' | 'dark';

/** One live view of the console inside a poster. `prepare` drives the real page into the state to show. */
export interface Shot {
  path: string;
  theme?: Theme;
  prepare?: (doc: Document) => void;
}

export interface Slide {
  id: string;
  layout: 'cover' | 'window' | 'phones' | 'split' | 'picture';
  theme: Theme;
  eyebrow: [number: string, label: string];
  title: ReactNode;
  sub: string;
  shots: Shot[];
}

/** Click the first element matching `selector` whose text contains `text`. */
function press(doc: Document, selector: string, text: string): void {
  for (const el of doc.querySelectorAll<HTMLElement>(selector)) {
    if (el.textContent?.includes(text)) {
      el.click();
      return;
    }
  }
}

/** Set a controlled input the way a person would, so React sees the change. */
function type(input: HTMLInputElement | null | undefined, value: string): void {
  if (!input) return;
  const view = input.ownerDocument.defaultView;
  if (!view) return;
  Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, 'value')?.set?.call(input, value);
  input.dispatchEvent(new view.Event('input', { bubbles: true }));
}

const openTab = (name: string) => (doc: Document) => press(doc, '.tabs button', name);

/** Scroll the page until the first element matching `selector` sits just under the top edge. */
const scrollTo = (selector: string) => (doc: Document) => {
  const el = doc.querySelector(selector);
  if (el) doc.defaultView?.scrollTo(0, el.getBoundingClientRect().top - 14);
};

/** Open the checks and bring them up next to the player. */
function showChecks(doc: Document): void {
  openTab('Checks')(doc);
  scrollTo('.item-panel .actions')(doc);
}

const BATCH_PRODUCTS = 6;

function fillBatch(doc: Document): void {
  const boxes = doc.querySelectorAll<HTMLInputElement>('.pick-products input[type="checkbox"]');
  for (const box of [...boxes].slice(0, BATCH_PRODUCTS)) {
    if (!box.checked) box.click();
  }
  type(doc.querySelector<HTMLInputElement>('.variant-picker input'), '3');
  type(doc.querySelector<HTMLInputElement>('.batch-settings input:not([type])'), 'Holiday gift guide');
}

export const SLIDES: Slide[] = [
  {
    id: 'cover',
    layout: 'cover',
    theme: 'dark',
    eyebrow: ['', 'AI commerce content engine'],
    title: (
      <>
        Product feed in.
        <br />
        <em>Reviewed</em> short
        <br />
        videos out.
      </>
    ),
    sub: 'Script, licensed media, compliance, render, captions, QC and human review as one self-hosted pipeline, with an API, an operator console and n8n workflows.',
    shots: [],
  },
  {
    id: 'board',
    layout: 'window',
    theme: 'dark',
    eyebrow: ['01', 'Production board'],
    title: (
      <>
        Every video, every stage, <em>live</em>.
      </>
    ),
    sub: 'One lane per pipeline stage with live p95 times and retry rates. Empty stages fold away so the work gets the room.',
    shots: [{ path: '/' }],
  },
  {
    id: 'batch',
    layout: 'window',
    theme: 'dark',
    eyebrow: ['02', 'Batch builder'],
    title: (
      <>
        {BATCH_PRODUCTS} products in, <em>{BATCH_PRODUCTS * 3} videos</em> out.
      </>
    ),
    sub: 'Pick products, variants, templates and a channel. The cost estimate is on screen before anything runs.',
    shots: [{ path: '/batches/new', prepare: fillBatch }],
  },
  {
    id: 'review',
    layout: 'window',
    theme: 'dark',
    eyebrow: ['03', 'Human review'],
    title: (
      <>
        A person signs off on <em>every</em> video.
      </>
    ),
    sub: 'Riskiest first, one key to approve or reject. Script, checks, licences and cost sit next to the player.',
    shots: [{ path: '/review' }],
  },
  {
    id: 'compliance',
    layout: 'window',
    theme: 'light',
    eyebrow: ['04', 'Compliance and QC'],
    title: (
      <>
        Checked by machine <em>before</em> a person looks.
      </>
    ),
    sub: 'Banned claims, price accuracy, disclosure and channel limits on the script, then technical QC on the rendered file.',
    shots: [{ path: '/review', prepare: showChecks }],
  },
  {
    id: 'licences',
    layout: 'window',
    theme: 'dark',
    eyebrow: ['05', 'Licensed media'],
    title: (
      <>
        Every file carries its <em>licence</em>.
      </>
    ),
    sub: 'Sourcing only picks media cleared for the target channel. Expired or restricted files are blocked, with the reason.',
    shots: [{ path: '/library', prepare: (doc) => press(doc, '.segmented button', 'Product shots') }],
  },
  {
    id: 'publishing',
    layout: 'window',
    theme: 'light',
    eyebrow: ['06', 'Publishing'],
    title: (
      <>
        Approved videos ship through <em>channel adapters</em>.
      </>
    ),
    sub: 'File export is live. Instagram Reels and TikTok Shop adapters validate every video in sandbox.',
    shots: [{ path: '/publishing' }],
  },
  {
    id: 'analytics',
    layout: 'window',
    theme: 'dark',
    eyebrow: ['07', 'Unit economics'],
    title: (
      <>
        Know what each video <em>costs</em> and earns.
      </>
    ),
    sub: 'Cost per approved video, settled commission, the funnel and stage health, all from the same ledger.',
    shots: [{ path: '/analytics' }],
  },
  {
    id: 'capacity',
    layout: 'window',
    theme: 'light',
    eyebrow: ['08', 'Capacity planner'],
    title: (
      <>
        Plan for <em>1,000 videos</em> a day.
      </>
    ),
    sub: 'Machines, reviewers and monthly cost for any daily target, from the same price book as the cost ledger.',
    shots: [{ path: '/capacity', prepare: scrollTo('.target') }],
  },
  {
    id: 'automation',
    layout: 'picture',
    theme: 'dark',
    eyebrow: ['09', 'Automation'],
    title: (
      <>
        Signed webhooks out, <em>n8n</em> workflows in.
      </>
    ),
    sub: 'Three example workflows ship switched on: new product to batch, review notifications and a daily report.',
    shots: [],
  },
  {
    id: 'mobile',
    layout: 'phones',
    theme: 'dark',
    eyebrow: ['10', 'Responsive'],
    title: (
      <>
        Run the queue
        <br />
        from a <em>phone</em>.
      </>
    ),
    sub: 'The same console at 390px: a tab bar, swipeable lanes and the full review workstation.',
    shots: [{ path: '/' }, { path: '/review' }, { path: '/analytics' }],
  },
  {
    id: 'mobile-light',
    layout: 'phones',
    theme: 'light',
    eyebrow: ['11', 'Responsive'],
    title: (
      <>
        Every page
        <br />
        works at <em>390px</em>.
      </>
    ),
    sub: 'Build a batch, check the channels and plan capacity without reaching for a laptop.',
    shots: [{ path: '/batches/new', prepare: fillBatch }, { path: '/publishing' }, { path: '/capacity' }],
  },
  {
    id: 'themes',
    layout: 'split',
    theme: 'dark',
    eyebrow: ['12', 'Light and dark'],
    title: (
      <>
        Paper by day, <em>screening room</em> by night.
      </>
    ),
    sub: 'Two themes from one token file. The design system is written down in DESIGN.md.',
    shots: [
      { path: '/review', theme: 'light' },
      { path: '/review', theme: 'dark' },
    ],
  },
];
