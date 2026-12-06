import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { post } from '../api.ts';
import { Empty, ErrorNote, Failure, Frame, PageHead, Risk, Skeleton, Skeletons } from '../components.tsx';
import { Icon } from '../icons.tsx';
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

  if (queue.isError && !queue.data) {
    return (
      <div className="page">
        <PageHead eyebrow="Human review" title="Review" />
        <Failure title="The review queue did not load" error={queue.error} onRetry={() => queue.refetch()} />
      </div>
    );
  }

  if (queue.isSuccess && items.length === 0) {
    return (
      <div className="page">
        <PageHead eyebrow="Human review" title="Review" />
        <Empty title="The queue is clear" icon="check">
          <p>New videos land here after auto QC. Start a batch to fill it.</p>
          <Link className="button primary" to="/batches/new">
            <Icon name="plus" size={16} />
            New batch
          </Link>
        </Empty>
      </div>
    );
  }

  return (
    <div className="page page-wide review">
      <PageHead
        eyebrow="Human review"
        title="Review"
        lede={
          queue.isPending ? (
            'Loading the queue.'
          ) : (
            <>
              {items.length} waiting, riskiest first. <kbd>A</kbd> approves, <kbd>R</kbd> rejects,{' '}
              <kbd>E</kbd> edits.
            </>
          )
        }
      >
        {selected.size > 0 ? (
          <button
            type="button"
            className="button primary"
            disabled={bulk.isPending}
            onClick={() => bulk.mutate([...selected])}
          >
            <Icon name="check" size={16} />
            Approve {selected.size} selected
          </button>
        ) : null}
      </PageHead>
      <ErrorNote error={bulk.error} />
      <div className="review-grid">
        <ol className="queue" aria-label="Review queue">
          {queue.isPending ? (
            <Skeletons count={7}>
              {(i) => (
                <li key={i} className="queue-loading">
                  <Skeleton width={16} height={16} radius={4} />
                  <Skeleton width={40} height={71} radius={5} />
                  <div>
                    <Skeleton width="90%" />
                    <Skeleton width="60%" height={11} />
                  </div>
                </li>
              )}
            </Skeletons>
          ) : null}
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
                    {item.product.title} · {templateName(item.templateId)}
                  </span>
                  <Risk value={item.risk} />
                </div>
              </Link>
            </li>
          ))}
        </ol>
        <div className="stage">
          {current.data ? <Player item={current.data} /> : <Skeleton className="player" />}
        </div>
        {current.data ? (
          <ItemPanel key={current.data.id} item={current.data} onDone={next} />
        ) : (
          <div className="panel item-panel">
            <Skeleton width="40%" height={11} />
            <Skeleton width="70%" height={26} />
            <Skeleton width="100%" height={62} radius={10} />
            <Skeleton width="100%" height={220} radius={10} />
          </div>
        )}
      </div>
    </div>
  );
}
