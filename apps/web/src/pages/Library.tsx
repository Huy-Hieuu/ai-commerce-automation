import { useState } from 'react';
import { fileUrl, type LibraryAsset } from '../api.ts';
import { PageHead } from '../components.tsx';
import { CHANNEL_LABEL } from '../format.ts';
import { useLibrary } from '../queries.ts';

const ROLES = [
  { id: 'all', label: 'Everything' },
  { id: 'product', label: 'Product shots' },
  { id: 'lifestyle', label: 'Lifestyle' },
  { id: 'music', label: 'Music' },
];

export function Library() {
  const media = useLibrary();
  const [role, setRole] = useState('all');
  const assets = (media.data ?? []).filter((m) => role === 'all' || m.role === role);
  const blocked = (media.data ?? []).filter((m) =>
    Object.values(m.licenceStatus).some((p) => p.length > 0),
  ).length;

  return (
    <div className="page page-wide">
      <PageHead
        title="Media library"
        lede={`Every file carries its licence. Sourcing only picks files cleared for the target channel. ${blocked} ${blocked === 1 ? 'file is' : 'files are'} restricted.`}
      />
      <fieldset className="segmented" aria-label="Filter by role">
        {ROLES.map((r) => (
          <button key={r.id} type="button" aria-pressed={role === r.id} onClick={() => setRole(r.id)}>
            {r.label}
          </button>
        ))}
      </fieldset>
      <ul className="asset-grid">
        {assets.map((asset) => (
          <Asset key={asset.id} asset={asset} />
        ))}
      </ul>
    </div>
  );
}

/** API messages name channels by id ("tiktok_shop"); show the names people know. */
function readable(text: string): string {
  return Object.entries(CHANNEL_LABEL).reduce((out, [kind, label]) => out.replaceAll(kind, label), text);
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Asset({ asset }: { asset: LibraryAsset }) {
  const restricted = Object.values(asset.licenceStatus).some((problems) => problems.length > 0);
  return (
    <li className="asset" data-restricted={restricted || undefined}>
      {asset.kind === 'image' ? (
        <img src={fileUrl(asset.storageKey)} alt="" loading="lazy" />
      ) : (
        <div className="asset-audio">
          <span>{asset.durationSec ? `${Math.round(asset.durationSec)}s music bed` : 'Audio'}</span>
          {/* biome-ignore lint/a11y/useMediaCaption: instrumental music bed, there is no speech to caption. */}
          <audio controls preload="none" src={fileUrl(asset.storageKey)} />
        </div>
      )}
      <div className="asset-body">
        <strong>{asset.title}</strong>
        <span className="muted small">
          {sentence(asset.licence.type.replaceAll('_', ' '))} from {asset.licence.holder}
          {asset.licence.reference ? `, ref ${asset.licence.reference}` : ''}
        </span>
        <ul className="licence-row" aria-label="Licence by channel">
          {Object.entries(asset.licenceStatus).map(([channel, problems]) => (
            <li key={channel} data-ok={problems.length === 0} title={problems.join('; ') || 'Cleared'}>
              {problems.length === 0 ? '✓' : '✕'} {CHANNEL_LABEL[channel] ?? channel}
            </li>
          ))}
        </ul>
        {restricted ? (
          <p className="restriction">
            {readable([...new Set(Object.values(asset.licenceStatus).flat())].join('. '))}.
          </p>
        ) : null}
        <span className="muted small">
          Used in {asset.uses} {asset.uses === 1 ? 'video' : 'videos'}
        </span>
      </div>
    </li>
  );
}
