import type { ReactNode } from 'react';

/**
 * Small, dependency-free charts. Marks are thin with rounded data ends, values and labels use
 * text inks (never the series colour), and every chart has a hover or text equivalent.
 */

export interface BarRow {
  key: string;
  label: ReactNode;
  value: number;
  /** Formatted value shown at the end of the row. */
  display: string;
  /** Stage tone (see styles/tokens.css), so a stage keeps its colour everywhere. */
  tone?: string;
  detail?: string;
}

/** Horizontal bars for one measure, sorted by the caller. */
export function BarList({ rows, label }: { rows: BarRow[]; label: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return (
    <ul className="bar-list" aria-label={label}>
      {rows.map((row) => (
        <li key={row.key} data-tone={row.tone} title={row.detail}>
          <span className="bar-label">{row.label}</span>
          <span className="bar-track" aria-hidden="true">
            <span style={{ width: `${Math.max(1.5, (row.value / max) * 100)}%` }} />
          </span>
          <span className="bar-value">{row.display}</span>
        </li>
      ))}
    </ul>
  );
}

export interface StackSeries<T> {
  key: string;
  label: string;
  /** CSS colour, usually a custom property. */
  color: string;
  value: (row: T) => number;
}

/**
 * Stacked columns over time. Hover or focus a column for its numbers; the table below is the
 * accessible view of the same data.
 */
export function StackedColumns<T>({
  rows,
  series,
  x,
  tip,
  label,
}: {
  rows: T[];
  series: StackSeries<T>[];
  x: (row: T) => string;
  tip: (row: T) => ReactNode;
  label: string;
}) {
  const totals = rows.map((row) => series.reduce((sum, s) => sum + s.value(row), 0));
  const top = niceCeiling(Math.max(...totals, 1));
  const ticks = [top, top / 2, 0];
  return (
    <figure className="columns" aria-label={label}>
      <ul className="legend">
        {series.map((s) => (
          <li key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
      <div className="columns-plot">
        <div className="columns-grid" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>
              <em>{t}</em>
            </span>
          ))}
        </div>
        <ol className="columns-bars">
          {rows.map((row, i) => (
            // biome-ignore lint/a11y/noNoninteractiveTabindex: columns are focusable so keyboard users get the tooltip.
            <li key={x(row)} tabIndex={0}>
              <span className="column" style={{ height: `${(totals[i]! / top) * 100}%` }}>
                {series.map((s) =>
                  s.value(row) > 0 ? (
                    <span key={s.key} style={{ flexGrow: s.value(row), background: s.color }} />
                  ) : null,
                )}
              </span>
              <span className="column-tip" role="tooltip">
                {tip(row)}
              </span>
              <span className="column-x">{i % 7 === 0 || i === rows.length - 1 ? x(row) : ''}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}

/** Rounds up to 1, 2 or 5 times a power of ten, so axis ticks read cleanly. */
export function niceCeiling(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) if (value <= step * power) return step * power;
  return 10 * power;
}

/** A trend line with no axes, for the corner of a stat tile. The tile's number carries the value. */
export function Spark({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const width = 120;
  const height = 32;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - 3 - ((v - min) / span) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg
      className="spark"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <polygon className="spark-area" points={`0,${height} ${points.join(' ')} ${width},${height}`} />
      <polyline className="spark-line" points={points.join(' ')} />
    </svg>
  );
}
