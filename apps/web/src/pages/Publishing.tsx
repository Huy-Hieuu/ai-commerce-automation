import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { type ItemSummary, post } from '../api.ts';
import {
  Empty,
  ErrorNote,
  Failure,
  Frame,
  PageHead,
  Skeleton,
  Skeletons,
  StatePill,
} from '../components.tsx';
import { ago, CHANNEL_LABEL } from '../format.ts';
import { Icon } from '../icons.tsx';
import { useChannels, useItems, useTemplateName } from '../queries.ts';
import { reviewerName } from './ItemPanel.tsx';

export function Publishing() {
  const client = useQueryClient();
  const channels = useChannels();
  const ready = useItems({ state: 'approved', limit: 200 });
  const templateName = useTemplateName();
  const recent = useItems({ state: 'scheduled,published', limit: 40 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [channelId, setChannelId] = useState('');

  useEffect(() => {
    if (channels.data && !channelId)
      setChannelId(channels.data.find((c) => c.kind === 'file_export')?.id ?? channels.data[0]!.id);
  }, [channels.data, channelId]);

  const schedule = useMutation({
    mutationFn: (ids: string[]) =>
      post<{ ok: number; failed: number }>('/items/bulk', {
        action: 'schedule',
        ids,
        channelId,
        reviewer: reviewerName(),
      }),
    onSuccess: () => {
      setSelected(new Set());
      client.invalidateQueries({ queryKey: ['items'] });
    },
  });

  const items = ready.data ?? [];
  const allSelected = items.length > 0 && selected.size === items.length;
  const sentTo = (kind: string) => recent.data?.filter((item) => item.publishedTo === kind).length ?? 0;

  return (
    <div className="page page-wide">
      <PageHead
        eyebrow="Channel adapters"
        title="Publishing"
        lede="Approved videos go out through channel adapters. Sandbox channels validate and never post."
      />

      <ul className="channel-grid">
        {channels.isPending ? (
          <Skeletons count={3}>
            {(i) => (
              <li key={i} className="channel">
                <Skeleton width="50%" height={18} />
                <Skeleton width="80%" height={11} />
                <Skeleton width="100%" height={40} radius={8} />
              </li>
            )}
          </Skeletons>
        ) : null}
        {channels.data?.map((c) => (
          <li key={c.id} className="channel">
            <header>
              <h2>{CHANNEL_LABEL[c.kind] ?? c.name}</h2>
              <span className="pill" data-tone={c.sandbox ? 'muted' : 'ok'}>
                <i aria-hidden="true" />
                {c.sandbox ? 'Sandbox' : 'Live'}
              </span>
            </header>
            <p>
              {c.sandbox
                ? 'Validates every video against the channel rules and never posts.'
                : 'Writes video, thumbnail, captions and a manifest for any CMS to pick up.'}
            </p>
            <dl>
              <div>
                <dt>Length</dt>
                <dd>
                  {c.rules.minDurationSec}-{c.rules.maxDurationSec}s
                </dd>
              </div>
              <div>
                <dt>Hashtags</dt>
                <dd>up to {c.rules.maxHashtags}</dd>
              </div>
              <div>
                <dt>Disclosure</dt>
                <dd>{c.rules.requiresDisclosure ? 'required' : 'optional'}</dd>
              </div>
              <div>
                <dt>Sent</dt>
                <dd>{sentTo(c.kind)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <section className="section">
        <div className="section-head">
          <h2>
            Ready to publish
            {items.length > 0 ? <span className="count">{items.length}</span> : null}
          </h2>
          {items.length > 0 ? (
            <div className="inline-controls">
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                aria-label="Publish to"
              >
                {channels.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {CHANNEL_LABEL[c.kind] ?? c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button primary"
                disabled={selected.size === 0 || schedule.isPending}
                onClick={() => schedule.mutate([...selected])}
              >
                <Icon name="publishing" size={16} />
                Publish {selected.size || ''} now
              </button>
            </div>
          ) : null}
        </div>
        <ErrorNote error={schedule.error} />
        {ready.isError && !ready.data ? (
          <Failure error={ready.error} onRetry={() => ready.refetch()} />
        ) : ready.isPending ? (
          <RowsLoading />
        ) : items.length === 0 ? (
          <Empty title="Nothing approved yet" icon="publishing">
            <p>Approved videos wait here until you pick a channel.</p>
            <Link className="button" to="/review">
              Open the review queue
            </Link>
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="cell-check">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={allSelected}
                      onChange={() => setSelected(allSelected ? new Set() : new Set(items.map((i) => i.id)))}
                    />
                  </th>
                  <th>Video</th>
                  <th>Template</th>
                  <th>Approved</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="cell-check">
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.product.title}`}
                        checked={selected.has(item.id)}
                        onChange={() =>
                          setSelected((prev) => {
                            const copy = new Set(prev);
                            if (copy.has(item.id)) copy.delete(item.id);
                            else copy.add(item.id);
                            return copy;
                          })
                        }
                      />
                    </td>
                    <td>
                      <VideoCell item={item} detail={item.hook} />
                    </td>
                    <td>{templateName(item.templateId)}</td>
                    <td className="cell-mono">{ago(item.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Recently sent</h2>
        </div>
        {recent.isError && !recent.data ? (
          <Failure error={recent.error} onRetry={() => recent.refetch()} />
        ) : recent.isPending ? (
          <RowsLoading />
        ) : recent.data.length === 0 ? (
          <Empty title="Nothing sent yet" icon="publishing">
            <p>Published videos show up here with the id the channel gave them.</p>
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Video</th>
                  <th>Sent to</th>
                  <th>Status</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {recent.data.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <VideoCell item={item} detail={item.brand.name} />
                    </td>
                    <td>
                      <span className="sent-to">
                        {item.publishedTo ? (CHANNEL_LABEL[item.publishedTo] ?? item.publishedTo) : '-'}
                        {item.externalId ? <code>{item.externalId}</code> : null}
                      </span>
                    </td>
                    <td>
                      <StatePill state={item.state} />
                    </td>
                    <td className="cell-mono">{ago(item.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function VideoCell({ item, detail }: { item: ItemSummary; detail: string | null }) {
  return (
    <Link to={`/items/${item.id}`} className="row-link">
      <Frame thumbnailKey={item.thumbnailKey} alt="" tone="done" />
      <span>
        <strong>{item.product.title}</strong>
        <small>{detail}</small>
      </span>
    </Link>
  );
}

function RowsLoading() {
  return (
    <ul className="rows-loading">
      <Skeletons count={4}>
        {(i) => (
          <li key={i}>
            <Skeleton width={34} height={60} radius={5} />
            <Skeleton width="30%" />
            <Skeleton width="14%" />
            <Skeleton width="10%" />
          </li>
        )}
      </Skeletons>
    </ul>
  );
}
