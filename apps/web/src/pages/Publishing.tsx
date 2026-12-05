import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { post } from '../api.ts';
import { Empty, ErrorNote, Frame, PageHead, StatePill } from '../components.tsx';
import { ago, CHANNEL_LABEL } from '../format.ts';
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

  return (
    <div className="page">
      <PageHead
        title="Publishing"
        lede="Approved videos go out through channel adapters. Sandbox channels validate and never post."
      />

      <section className="section">
        <div className="section-head">
          <h2>Ready to publish</h2>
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
                Publish {selected.size || ''} now
              </button>
            </div>
          ) : null}
        </div>
        <ErrorNote error={schedule.error} />
        {items.length === 0 ? (
          <Empty title="Nothing approved yet">
            <p>Approved videos wait here until you pick a channel.</p>
          </Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>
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
                  <td>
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
                    <Link to={`/items/${item.id}`} className="row-link">
                      <Frame thumbnailKey={item.thumbnailKey} alt="" tone="done" />
                      <span>
                        <strong>{item.product.title}</strong>
                        <small>{item.hook}</small>
                      </span>
                    </Link>
                  </td>
                  <td>{templateName(item.templateId)}</td>
                  <td>{ago(item.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Recently sent</h2>
        </div>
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
            {recent.data?.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link to={`/items/${item.id}`} className="row-link">
                    <Frame thumbnailKey={item.thumbnailKey} alt="" tone="done" />
                    <span>
                      <strong>{item.product.title}</strong>
                      <small>{item.brand.name}</small>
                    </span>
                  </Link>
                </td>
                <td>
                  <span className="sent-to">
                    {item.publishedTo ? (CHANNEL_LABEL[item.publishedTo] ?? item.publishedTo) : '-'}
                    {item.externalId ? <small>{item.externalId}</small> : null}
                  </span>
                </td>
                <td>
                  <StatePill state={item.state} />
                </td>
                <td>{ago(item.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
