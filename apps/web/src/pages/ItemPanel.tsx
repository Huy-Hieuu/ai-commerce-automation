import type { Script } from '@aca/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { fileUrl, type ItemDetail, post } from '../api.ts';
import { Checks, ErrorNote, Risk, StatePill } from '../components.tsx';
import { CHANNEL_LABEL, dateTime, money } from '../format.ts';
import { useChannels, useTemplateName } from '../queries.ts';

const REJECT_REASONS = [
  'Hook is weak',
  'Visuals do not match the product',
  'Claim needs a source',
  'Off brand voice',
];
type Tab = 'script' | 'checks' | 'media' | 'history';

export function reviewerName(): string {
  return localStorage.getItem('reviewer') ?? 'reviewer';
}

/** Video player sized for 9:16 output. Keyed by run so an edit loads the new render. */
export function Player({ item }: { item: ItemDetail }) {
  const { videoKey, thumbnailKey, captionsKey } = item.outputs;
  if (!videoKey) return <div className="player player-empty">The video appears here after rendering.</div>;
  return (
    <video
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
    <div className="panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow-line">
            <i style={{ background: item.brand.accentColor }} /> {item.brand.name},{' '}
            {templateName(item.templateId)}, variant {item.variant + 1}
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
      </div>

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
            {(['script', 'checks', 'media', 'history'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
                {t === 'script'
                  ? 'Script'
                  : t === 'checks'
                    ? 'Checks'
                    : t === 'media'
                      ? 'Media and licences'
                      : 'History and cost'}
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
      <div className="actions">
        <p className="muted">
          Failed in {item.failure?.stage}: {item.failure?.message}
        </p>
        <button
          type="button"
          className="button primary"
          disabled={act.isPending}
          onClick={() => act.mutate({ action: 'retry', body: { actor: reviewerName() } })}
        >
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
      <p className="script-angle">{script.angle}</p>
      <blockquote>{script.hook}</blockquote>
      <ol className="beats">
        {script.beats.map((beat, i) => (
          <li key={`${i}-${beat.text}`}>
            <span>{beat.text}</span>
            <small>{beat.visual} shot</small>
          </li>
        ))}
      </ol>
      <p className="script-cta">{script.cta}</p>
      <h4>Post caption</h4>
      <p className="caption-text">{script.caption}</p>
      <p className="hashtags">{script.hashtags.join(' ')}</p>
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
          Beat {i + 1} <small>{beat.visual} shot</small>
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
          Save and re-render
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
            <span className="audio-chip">Music</span>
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
        </li>
      ))}
    </ul>
  );
}

function HistoryView({ item }: { item: ItemDetail }) {
  return (
    <div className="stack">
      <ol className="timeline">
        {item.timeline.map((event) => (
          <li key={event.id}>
            <time>{dateTime(event.createdAt)}</time>
            <span>
              {event.action.replaceAll('_', ' ')}
              {event.toState ? ` to ${event.toState}` : ''}
            </span>
            <small>{event.actor}</small>
          </li>
        ))}
      </ol>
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
      <p className="muted small">* Estimated from the price book.</p>
      {item.publications.map((p) => (
        <p key={p.id} className="muted small">
          {p.status} {p.externalId ? `as ${p.externalId}` : ''}{' '}
          {p.publishedAt ? `on ${dateTime(p.publishedAt)}` : ''}
        </p>
      ))}
    </div>
  );
}
