import { Link, useParams } from 'react-router';
import { Failure, PageHead, Skeleton } from '../components.tsx';
import { Icon } from '../icons.tsx';
import { useItem } from '../queries.ts';
import { ItemPanel, Player } from './ItemPanel.tsx';

export function ItemPage() {
  const { id } = useParams();
  const item = useItem(id);
  return (
    <div className="page page-wide">
      <PageHead eyebrow="Video" title={item.data?.product.title ?? 'Video'}>
        <Link className="button" to="/">
          <span className="flip">
            <Icon name="arrow" size={16} />
          </span>
          Board
        </Link>
      </PageHead>
      {item.isError && !item.data ? (
        <Failure title="This video did not load" error={item.error} onRetry={() => item.refetch()} />
      ) : (
        <div className="item-grid">
          <div className="stage">
            {item.data ? <Player item={item.data} /> : <Skeleton className="player" />}
          </div>
          {item.data ? (
            <ItemPanel key={item.data.id} item={item.data} />
          ) : (
            <div className="panel item-panel">
              <Skeleton width="40%" height={11} />
              <Skeleton width="70%" height={26} />
              <Skeleton width="100%" height={62} radius={10} />
              <Skeleton width="100%" height={220} radius={10} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
