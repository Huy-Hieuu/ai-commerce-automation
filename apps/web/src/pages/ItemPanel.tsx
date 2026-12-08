import { licenceProblems, type Script } from '@aca/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { fileUrl, type ItemDetail, type MediaAsset, post } from '../api.ts';
import { BrandLine, Checks, ErrorNote, Risk, StatePill } from '../components.tsx';
import { CHANNEL_LABEL, dateTime, megabytes, money, timecode } from '../format.ts';
import { Icon } from '../icons.tsx';
import { useChannels, useTemplateName } from '../queries.ts';

const REJECT_REASONS = [
  'Hook is weak',
  'Visuals do not match the product',
  'Claim needs a source',
  'Off brand voice',
];
const TABS = [
  { id: 'script', label: 'Script' },
  { id: 'checks', label: 'Checks' },
  { id: 'media', label: 'Licences' },
  { id: 'history', label: 'History' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function reviewerName(): string {
  return localStorage.getItem('reviewer') ?? 'reviewer';
}

/**
 * The 9:16 player with its cut list: one block per spoken part of the video, sized by its length.
 * Selecting a block jumps there. Keyed by run so an edit loads the new render.
 */
export function Player({ item }: { item: ItemDetail }) {
  const { videoKey, thumbnailKey, captionsKey, segments, bytes } = item.outputs;
  const video = useRef<HTMLVideoElement>(null);
  const templateName = useTemplateName();
  if (!videoKey) {
    return (
      <div className="player player-empty">
        <Icon name="clock" size={22} />
        <p>The video appears here after rendering.</p>
      </div>
    );
  }
  const length = segments?.at(-1)?.endSec ?? item.durationSec ?? 0;
  return (
    <figure className="screen">
      <video
        ref={video}
        key={`${item.id}-${item.run}`}
        className="player"
        src={fileUrl(videoKey)}
        poster={thumbnailKey ? fileUrl(thumbnailKey) : undefined}
        controls
        playsInline
        preload="metadata"
      >
        {/* Captions are burned in; the WebVTT sidecar is offered for screen readers and search. */}
        <track
          kind="captions"
          srcLang="en"
          label="English"
          src={captionsKey ? fileUrl(captionsKey) : undefined}
        />
      </video>
      {segments?.length ? (
        <ol className="cutlist" aria-label="Cut list">
          {segments.map((segment) => (
            <li
              key={segment.startSec}
              data-kind={segment.kind}
              style={{ flexGrow: segment.endSec - segment.startSec }}
            >
              <button
                type="button"
                title={`${timecode(segment.startSec)} ${segment.text}`}
                onClick={() => {
                  if (!video.current) return;
                  video.current.currentTime = segment.startSec;
                  void video.current.play();
                }}
              >
                <span className="visually-hidden">
                  {segment.kind} at {timecode(segment.startSec)}: {segment.text}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <figcaption className="screen-meta">
        <span>{timecode(length)}</span>
        <span>1080 x 1920</span>
        <span>{item.outputs.renderer === 'hyperframes' ? 'HyperFrames · local' : 'SVG + FFmpeg'}</span>
        <span>{templateName(item.templateId)}</span>
        {bytes ? <span>{megabytes(bytes)}</span> : null}
        {item.run > 1 ? <span>run {item.run}</span> : null}
      </figcaption>
    </figure>
  );
}

/**
 * Everything a reviewer needs next to the player, plus the actions the state machine allows.
 * `onDone` fires after approve, reject or edit so the queue can move on.
 */
export function ItemPanel({ item, onDone }: { item: ItemDetail; onDone?: () => void }) {
  const client = useQueryClient();
  const [tab, setTab] = useState<Tab>('script');
  const templateName = useTemplateName();
  const [editing, setEditing] = useState<Script | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState(REJECT_REASONS[0]!);
  const reasonId = useId();
  // Callers key the panel by item id, so state and the review timer reset per item.
  const opened = useRef(Date.now());

  const spent = () => Math.min(3_600, Math.round((Date.now() - opened.current) / 1000));
  const act = useMutation({
    mutationFn: ({ action, body }: { action: string; body: unknown }) =>
      post(`/items/${item.id}/${action}`, body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['items'] });
      await client.invalidateQueries({ queryKey: ['item', item.id] });
      setEditing(null);
      setRejecting(false);
      onDone?.();
    },
  });

  const can = (action: string) => item.actions.includes(action);
  const review = { reviewer: reviewerName(), seconds: spent() };

  // Keyboard flow for the review queue: A approves, R opens reject, E edits.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (editing || rejecting || act.isPending) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'a' && can('approve'))
        act.mutate({ action: 'approve', body: { reviewer: reviewerName(), seconds: spent() } });
      if (event.key === 'r' && can('reject')) setRejecting(true);
      if (event.key === 'e' && can('edit') && item.script) setEditing(structuredClone(item.script));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="panel item-panel">
      <div className="panel-head">
        <p className="eyebrow-line">
          <BrandLine name={item.brand.name} color={item.brand.accentColor} />
          <span>{templateName(item.templateId)}</span>
          <span>Variant {item.variant + 1}</span>
        </p>
        <h2>{item.product.title}</h2>
        <div className="panel-tags">
          <StatePill state={item.state} />
          <Risk value={item.risk} />
          {item.scriptEdited ? (
            <span className="pill" data-tone="muted">
              Edited
            </span>
          ) : null}
        </div>
      </div>

      <Verdicts item={item} onOpen={setTab} />

      {can('approve') || can('reject') || can('edit') ? (
        <div className="actions">
          <button
            type="button"
            className="button primary"
            disabled={!can('approve') || act.isPending}
            onClick={() => act.mutate({ action: 'approve', body: review })}
          >
            Approve <kbd>A</kbd>
          </button>
          <button
            type="button"
            className="button"
            disabled={!can('reject')}
            onClick={() => setRejecting(true)}
          >
            Reject <kbd>R</kbd>
          </button>
          <button
            type="button"
            className="button"
            disabled={!can('edit') || !item.script}
            onClick={() => item.script && setEditing(structuredClone(item.script))}
          >
            Edit script <kbd>E</kbd>
          </button>
        </div>
      ) : null}
      <OpsActions item={item} />

      {rejecting ? (
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            act.mutate({ action: 'reject', body: { ...review, reason } });
          }}
        >
          <label htmlFor={reasonId}>Why is it rejected?</label>
          <div className="choice-row">
            {REJECT_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                className="chip"
                aria-pressed={reason === r}
                onClick={() => setReason(r)}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            id={reasonId}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
          />
          <div className="form-actions">
            <button type="submit" className="button danger" disabled={!reason.trim() || act.isPending}>
              Reject video
            </button>
            <button type="button" className="button ghost" onClick={() => setRejecting(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      <ErrorNote error={act.error} />

      {editing ? (
        <ScriptEditor
          script={editing}
          onChange={setEditing}
          busy={act.isPending}
          onCancel={() => setEditing(null)}
          onSave={() => act.mutate({ action: 'edit', body: { ...review, script: editing } })}
        />
      ) : (
        <>
          <div className="tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'script' ? <ScriptView item={item} /> : null}
          {tab === 'checks' ? (
            <div className="stack">
              <Checks title="Compliance" report={item.compliance} />
              <Checks title="Auto QC" report={item.qc} />
            </div>
          ) : null}
          {tab === 'media' ? <MediaView item={item} /> : null}
          {tab === 'history' ? <HistoryView item={item} /> : null}
        </>
      )}
    </div>
  );
}

/** Whether a file's licence covers this video's channel today. Same rule the compliance stage runs. */
const cleared = (media: MediaAsset, item: ItemDetail) =>
  licenceProblems(media.licence, item.channel.kind, new Date()).length === 0;

/** The three gates a video passes before a person sees it, each a shortcut to its evidence. */
function Verdicts({ item, onOpen }: { item: ItemDetail; onOpen: (tab: Tab) => void }) {
  const gates: { id: string; tab: Tab; label: string; passed: boolean | null; detail: string }[] = [
    {
      id: 'compliance',
      tab: 'checks',
      label: 'Compliance',
      passed: item.compliance?.passed ?? null,
      detail: item.compliance ? `${item.compliance.checks.length} checks` : 'Not run yet',
    },
    {
      id: 'qc',
      tab: 'checks',
      label: 'Auto QC',
      passed: item.qc?.passed ?? null,
      detail: item.qc ? `${item.qc.checks.length} checks` : 'Not run yet',
    },
    {
      id: 'licences',
      tab: 'media',
      label: 'Licences',
      passed: item.media.length ? item.media.every((m) => cleared(m, item)) : null,
      detail: item.media.length ? `${item.media.length} files` : 'Not sourced yet',
    },
  ];
  return (
    <ul className="verdicts">
      {gates.map((gate) => (
        <li key={gate.id} data-passed={gate.passed ?? 'pending'}>
          <button type="button" onClick={() => onOpen(gate.tab)}>
            <b>
              <Icon name={gate.passed == null ? 'clock' : gate.passed ? 'check' : 'close'} size={13} />
            </b>
            <span>
              <strong>{gate.label}</strong>
              <small>
                {gate.passed == null ? gate.detail : `${gate.passed ? 'Passed' : 'Failed'}, ${gate.detail}`}
              </small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function OpsActions({ item }: { item: ItemDetail }) {
  const client = useQueryClient();
  const channels = useChannels();
  const [channelId, setChannelId] = useState(item.channelId);
  const act = useMutation({
    mutationFn: ({ action, body }: { action: string; body: unknown }) =>
      post(`/items/${item.id}/${action}`, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['item', item.id] }),
  });
  if (item.state === 'failed') {
    return (
      <div className="failure-note">
        <p>
          <b>Failed in {item.failure?.stage}.</b> {item.failure?.message}
        </p>
        <button
          type="button"
          className="button primary"
          disabled={act.isPending}
          onClick={() => act.mutate({ action: 'retry', body: { actor: reviewerName() } })}
        >
          <Icon name="retry" size={16} />
          Retry from {item.failure?.stage}
        </button>
        <ErrorNote error={act.error} />
      </div>
    );
  }
  if (item.state !== 'approved') return null;
  return (
    <div className="actions">
      <select value={channelId} onChange={(event) => setChannelId(event.target.value)} aria-label="Channel">
        {channels.data?.map((c) => (
          <option key={c.id} value={c.id}>
            {CHANNEL_LABEL[c.kind] ?? c.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="button primary"
        disabled={act.isPending}
        onClick={() => act.mutate({ action: 'schedule', body: { channelId, actor: reviewerName() } })}
      >
        Publish now
      </button>
      <ErrorNote error={act.error} />
    </div>
  );
}

function ScriptView({ item }: { item: ItemDetail }) {
  const script = item.script;
  if (!script) return <p className="muted">The script is being written.</p>;
  return (
    <div className="script">
      <p className="eyebrow">{script.angle}</p>
      <blockquote>{script.hook}</blockquote>
      <ol className="beats">
        {script.beats.map((beat, i) => (
          <li key={`${i}-${beat.text}`}>
            <span>{beat.text}</span>
            <small>{beat.visual} shot</small>
          </li>
        ))}
      </ol>
      <p className="script-cta">
        <Icon name="arrow" size={15} />
        {script.cta}
      </p>
      <div className="post-caption">
        <p className="eyebrow">Post caption</p>
        <p>{script.caption}</p>
        <p className="hashtags">{script.hashtags.join(' ')}</p>
      </div>
      <p className="muted small">
        Uses approved claims: {script.claimsUsed.length ? script.claimsUsed.join(', ') : 'none'}
      </p>
    </div>
  );
}

function ScriptEditor({
  script,
  onChange,
  onSave,
  onCancel,
  busy,
}: {
  script: Script;
  onChange: (script: Script) => void;
  onSave: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <p className="muted">Saving re-runs compliance, render, captions and QC on the new script.</p>
      <label>
        Hook
        <input
          value={script.hook}
          maxLength={90}
          onChange={(e) => onChange({ ...script, hook: e.target.value })}
        />
      </label>
      {script.beats.map((beat, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: beats are a fixed-length list edited in place, never reordered.
        <label key={i}>
          <span>
            Beat {i + 1} <small>{beat.visual} shot</small>
          </span>
          <input
            value={beat.text}
            maxLength={140}
            onChange={(e) =>
              onChange({
                ...script,
                beats: script.beats.map((b, j) => (j === i ? { ...b, text: e.target.value } : b)),
              })
            }
          />
        </label>
      ))}
      <label>
        Call to action
        <input
          value={script.cta}
          maxLength={60}
          onChange={(e) => onChange({ ...script, cta: e.target.value })}
        />
      </label>
      <label>
        Post caption
        <textarea
          rows={4}
          value={script.caption}
          onChange={(e) => onChange({ ...script, caption: e.target.value })}
        />
      </label>
      <div className="form-actions">
        <button type="submit" className="button primary" disabled={busy}>
          {busy ? 'Saving' : 'Save and re-render'}
        </button>
        <button type="button" className="button ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function MediaView({ item }: { item: ItemDetail }) {
  if (item.media.length === 0) return <p className="muted">Media is picked in the sourcing stage.</p>;
  return (
    <ul className="media-list">
      {item.media.map((m) => (
        <li key={m.id}>
          {m.kind === 'image' ? (
            <img src={fileUrl(m.storageKey)} alt="" loading="lazy" />
          ) : (
            <span className="audio-chip">
              <Icon name="music" />
            </span>
          )}
          <div>
            <strong>{m.title}</strong>
            <span>
              {m.licence.type.replaceAll('_', ' ')} from {m.licence.holder}
            </span>
            <small>
              {m.licence.channels.includes('*')
                ? 'All channels'
                : m.licence.channels.map((c) => CHANNEL_LABEL[c] ?? c).join(', ')}
              {m.licence.expiresAt ? `, until ${m.licence.expiresAt.slice(0, 10)}` : ''}
            </small>
          </div>
          <span className="pill" data-tone={cleared(m, item) ? 'ok' : 'fail'}>
            <i aria-hidden="true" />
            {cleared(m, item) ? 'Cleared' : 'Restricted'}
          </span>
        </li>
      ))}
    </ul>
  );
}

function HistoryView({ item }: { item: ItemDetail }) {
  return (
    <div className="stack">
      <section className="stage-attempts" aria-label="Stage attempts">
        <h3>Stage attempts</h3>
        <p className="muted small">Actual run durations, including failures and retries.</p>
        <table className="costs">
          <thead>
            <tr>
              <th>Stage</th>
              <th>Attempt</th>
              <th>Result</th>
              <th className="num">Time</th>
            </tr>
          </thead>
          <tbody>
            {item.stageRuns.map((run) => (
              <tr key={run.id}>
                <td>
                  {run.stage}
                  {run.error ? (
                    <details>
                      <summary>Error details</summary>
                      <pre>{run.error}</pre>
                    </details>
                  ) : null}
                </td>
                <td>
                  {run.run}.{run.attempt}
                </td>
                <td>
                  <span className="pill" data-tone={run.status === 'succeeded' ? 'ok' : 'fail'}>
                    {run.status}
                  </span>
                </td>
                <td className="num">{(run.durationMs / 1000).toFixed(1)}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <details>
        <summary>Audit trail · {item.timeline.length} events</summary>
        <ol className="timeline">
          {item.timeline.map((event) => (
            <li key={event.id} data-tone={event.toState ?? undefined}>
              <time>{dateTime(event.createdAt)}</time>
              <span>
                {event.action.replaceAll('_', ' ')}
                {event.toState ? ` to ${event.toState}` : ''}
              </span>
              <small>{event.actor}</small>
            </li>
          ))}
        </ol>
      </details>
      <table className="costs">
        <caption>
          Cost so far <b>{money(item.costTotalUsd, 4)}</b>
        </caption>
        <tbody>
          {item.costs.map((cost) => (
            <tr key={cost.id}>
              <td>{cost.stage}</td>
              <td>{cost.kind}</td>
              <td>
                {Math.round(cost.quantity)} {cost.unit}
              </td>
              <td className="num">
                {money(cost.amountUsd, 4)}
                {cost.estimated ? '*' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        * Estimated from the price book. Failed attempts are shown above; this ledger records successful stage
        outcomes.
      </p>
      {item.publications.map((p) => (
        <p key={p.id} className="muted small">
          {p.status} {p.externalId ? `as ${p.externalId}` : ''}{' '}
          {p.publishedAt ? `on ${dateTime(p.publishedAt)}` : ''}
        </p>
      ))}
    </div>
  );
}
