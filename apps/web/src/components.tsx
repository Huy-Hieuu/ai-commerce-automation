import type { Check, ItemState, Report } from '@aca/core';
import type { ReactNode } from 'react';
import { fileUrl } from './api.ts';
import { STATE_LABEL, STATE_TONE } from './format.ts';

/** A 9:16 frame: the rendered thumbnail when there is one, otherwise the product shot under a stage tint. */
export function Frame({
  thumbnailKey,
  fallbackKey,
  tone,
  alt,
  size = 'sm',
}: {
  thumbnailKey?: string | null;
  fallbackKey?: string | null;
  tone?: string;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const key = thumbnailKey ?? fallbackKey;
  return (
    <div className={`frame frame-${size}`} data-tone={tone} data-pending={!thumbnailKey || undefined}>
      {key ? <img src={fileUrl(key)} alt={alt} loading="lazy" /> : null}
    </div>
  );
}

export function StatePill({ state }: { state: ItemState }) {
  return (
    <span className="pill" data-tone={STATE_TONE[state]}>
      {STATE_LABEL[state]}
    </span>
  );
}

/** Risk 0..1 as five ticks, so it reads at a glance in a dense list. */
export function Risk({ value }: { value: number | null }) {
  if (value == null) return null;
  const level = value >= 0.6 ? 'high' : value >= 0.35 ? 'medium' : 'low';
  const lit = Math.max(1, Math.round(value * 5));
  return (
    <span className="risk" data-level={level} title={`Risk ${value.toFixed(2)}`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} data-on={i < lit || undefined} />
      ))}
      <span>{level} risk</span>
    </span>
  );
}

const MARK: Record<Check['status'], string> = { pass: '✓', warn: '!', fail: '✕' };

export function Checks({ report, title }: { report: Report | null; title: string }) {
  if (!report) return <p className="muted">{title}: not run yet.</p>;
  return (
    <section className="checks">
      <h4>
        {title} <span data-ok={report.passed}>{report.passed ? 'passed' : 'failed'}</span>
      </h4>
      <ul>
        {report.checks.map((check) => (
          <li key={check.id} data-status={check.status}>
            <b role="img" aria-label={check.status}>
              {MARK[check.status]}
            </b>
            <span>{check.label}</span>
            <small>{check.detail}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function PageHead({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lede ? <p>{lede}</p> : null}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </header>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p className="error" role="alert">
      {(error as Error).message}
    </p>
  );
}
