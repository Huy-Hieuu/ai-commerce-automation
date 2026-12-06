import type { Check, ItemState, Report } from '@aca/core';
import type { CSSProperties, ReactNode } from 'react';
import { fileUrl } from './api.ts';
import { readable, STATE_LABEL, STATE_TONE } from './format.ts';
import { Icon, type IconName } from './icons.tsx';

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
      <i aria-hidden="true" />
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
      <span className="risk-ticks" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} data-on={i < lit || undefined} />
        ))}
      </span>
      <span>{level} risk</span>
    </span>
  );
}

const MARK: Record<Check['status'], IconName> = { pass: 'check', warn: 'alert', fail: 'close' };

export function Checks({ report, title }: { report: Report | null; title: string }) {
  if (!report) return <p className="muted">{title}: not run yet.</p>;
  return (
    <section className="checks">
      <h4>
        {title}
        <span className="pill" data-tone={report.passed ? 'ok' : 'fail'}>
          <i aria-hidden="true" />
          {report.passed ? 'Passed' : 'Failed'}
        </span>
      </h4>
      <ul>
        {report.checks.map((check) => (
          <li key={check.id} data-status={check.status}>
            <b role="img" aria-label={check.status}>
              <Icon name={MARK[check.status]} size={12} />
            </b>
            <span>{check.label}</span>
            <small>{readable(check.detail)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Empty({
  title,
  icon = 'inbox',
  children,
}: {
  title: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function PageHead({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </header>
  );
}

/** An inline error for a failed action. Renders nothing when there is no error. */
export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p className="error" role="alert">
      <Icon name="alert" size={16} />
      {(error as Error).message}
    </p>
  );
}

/** A page-level error: the data this view needs did not load. */
export function Failure({
  title = 'This view did not load',
  error,
  onRetry,
}: {
  title?: string;
  error: unknown;
  onRetry?: () => void;
}) {
  return (
    <div className="empty failure" role="alert">
      <span className="empty-icon">
        <Icon name="alert" size={22} />
      </span>
      <h3>{title}</h3>
      <p>{(error as Error)?.message ?? 'The API did not answer.'}</p>
      {onRetry ? (
        <button type="button" className="button" onClick={onRetry}>
          <Icon name="retry" size={16} />
          Try again
        </button>
      ) : null}
    </div>
  );
}

/** A shimmering placeholder with the size of the thing that is loading. */
export function Skeleton({
  width,
  height = 14,
  radius,
  className,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number;
  className?: string;
}) {
  const style: CSSProperties = { width, height, borderRadius: radius };
  return <span className={`skeleton${className ? ` ${className}` : ''}`} style={style} aria-hidden="true" />;
}

/** `count` placeholders, for lists and grids. */
export function Skeletons({ count, children }: { count: number; children: (index: number) => ReactNode }) {
  return <>{Array.from({ length: count }, (_, i) => children(i))}</>;
}

/** One headline number with its label, and an optional line of context under it. */
export function Stat({
  label,
  value,
  note,
  tone,
  loading,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: string;
  loading?: boolean;
}) {
  return (
    <div className="stat" data-tone={loading ? undefined : tone}>
      <dt>{label}</dt>
      <dd>{loading ? <Skeleton width={72} height={26} /> : value}</dd>
      {loading ? <Skeleton width="70%" height={11} /> : note ? <small>{note}</small> : null}
    </div>
  );
}

export interface Signal {
  key: string;
  label: string;
  tone: string;
  value: number;
}

/**
 * The colour-bar strip: one segment per stage, sized by how many videos are in it. Empty stages keep
 * a sliver, so the order of the pipeline always reads.
 */
export function SignalStrip({ signals, label }: { signals: Signal[]; label: string }) {
  return (
    <ul className="signal-strip" aria-label={label}>
      {signals.map((s) => (
        <li
          key={s.key}
          data-tone={s.tone}
          data-empty={s.value === 0 || undefined}
          style={{ flexGrow: Math.max(s.value, 0.35) }}
          title={`${s.label}: ${s.value}`}
        >
          <span className="visually-hidden">
            {s.label}: {s.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function BrandLine({ name, color }: { name: string; color: string }) {
  return (
    <span className="brand-line">
      <i style={{ background: color }} aria-hidden="true" />
      {name}
    </span>
  );
}
