import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { post } from '../api.ts';
import { Empty, ErrorNote, Frame, PageHead, Risk } from '../components.tsx';
import { useItem, useItems, useTemplateName } from '../queries.ts';
import { ItemPanel, Player, reviewerName } from './ItemPanel.tsx';

export function Review() {
  const { id } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const queue = useItems({ state: 'review', limit: 500 });
  const templateName = useTemplateName();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Riskiest first: the reviewer's attention goes where the checks were least sure.
  const items = [...(queue.data ?? [])].sort(
    (a, b) => (b.risk ?? 0) - (a.risk ?? 0) || a.updatedAt.localeCompare(b.updatedAt),
  );
  const currentId = id && items.some((i) => i.id === id) ? id : items[0]?.id;
  const current = useItem(currentId);

  const bulk = useMutation({
    mutationFn: (ids: string[]) =>
      post<{ ok: number; failed: number }>('/items/bulk', {
        action: 'approve',
        ids,
        reviewer: reviewerName(),
        secondsEach: 10,
      }),
    onSuccess: () => {
      setSelected(new Set());
      client.invalidateQueries({ queryKey: ['items'] });
    },
  });

  const next = () => {
    const index = items.findIndex((i) => i.id === currentId);
    const following = items[index + 1] ?? items[index - 1];
    navigate(following ? `/review/${following.id}` : '/review', { replace: true });
  };

  const toggle = (itemId: string) =>
    setSelected((prev) => {
      const copy = new Set(prev);
      if (copy.has(itemId)) copy.delete(itemId);
      else copy.add(itemId);
      return copy;
    });

  if (queue.isSuccess && items.length === 0) {
    return (
      <div className="page">
        <PageHead title="Review" />
        <Empty title="The queue is clear">
          <p>New videos land here after auto QC. Start a batch to fill it.</p>
          <Link className="button primary" to="/batches/new">
            New batch
          </Link>
        </Empty>
      </div>
    );
  }

  return (
    <div className="page page-wide review">
      <PageHead
        title="Review"
        lede={`${items.length} waiting, riskiest first. A approves, R rejects, E edits.`}
      >
        {selected.size > 0 ? (
          <button
            type="button"
            className="button primary"
            disabled={bulk.isPending}
            onClick={() => bulk.mutate([...selected])}
          >
            Approve {selected.size} selected
          </button>
        ) : null}
      </PageHead>
      <ErrorNote error={bulk.error} />
      <div className="review-grid">
        <ol className="queue" aria-label="Review queue">
          {items.map((item) => (
            <li key={item.id} aria-current={item.id === currentId || undefined}>
              <input
                type="checkbox"
                aria-label={`Select ${item.product.title}`}
                checked={selected.has(item.id)}
                onChange={() => toggle(item.id)}
              />
              <Link to={`/review/${item.id}`}>
                <Frame thumbnailKey={item.thumbnailKey} alt="" tone="review" />
                <div>
                  <strong>{item.hook ?? item.product.title}</strong>
                  <span>
                    {item.product.title}, {templateName(item.templateId)}
                  </span>
                  <Risk value={item.risk} />
                </div>
              </Link>
            </li>
          ))}
        </ol>
        <div className="stage">
          {current.data ? <Player item={current.data} /> : <div className="player player-empty" />}
        </div>
        {current.data ? (
          <ItemPanel key={current.data.id} item={current.data} onDone={next} />
        ) : (
          <div className="panel" />
        )}
      </div>
    </div>
  );
}
