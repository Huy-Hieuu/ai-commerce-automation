import { Link, useParams } from 'react-router';
import { ErrorNote, PageHead } from '../components.tsx';
import { useItem } from '../queries.ts';
import { ItemPanel, Player } from './ItemPanel.tsx';

export function ItemPage() {
  const { id } = useParams();
  const item = useItem(id);
  return (
    <div className="page page-wide">
      <PageHead title="Video" lede={<Link to="/">Back to the board</Link>} />
      <ErrorNote error={item.error} />
      {item.data ? (
        <div className="item-grid">
          <div className="stage">
            <Player item={item.data} />
          </div>
          <ItemPanel key={item.data.id} item={item.data} />
        </div>
      ) : null}
    </div>
  );
}
