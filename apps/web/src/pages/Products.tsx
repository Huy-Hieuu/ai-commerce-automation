import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { fileUrl, post } from '../api.ts';
import { BrandLine, Empty, ErrorNote, Failure, PageHead, Skeleton, Skeletons } from '../components.tsx';
import { plural, price } from '../format.ts';
import { Icon } from '../icons.tsx';
import { useBrands, useProducts } from '../queries.ts';

const SAMPLE_CSV = `brand,sku,title,category,price,compare_at,features,claims
kova-home,KOV-MUG-07,Speckled Stoneware Mug,home,18.00,,Holds 350 ml|Speckled glaze,Dishwasher safe|Microwave safe`;

export function Products() {
  const products = useProducts();
  const brands = useBrands();
  const navigate = useNavigate();
  const [brand, setBrand] = useState<string>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  const list = (products.data ?? []).filter((p) => brand === 'all' || p.brand.slug === brand);
  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="page page-wide">
      <PageHead
        eyebrow="Catalogue"
        title="Products"
        lede="The catalogue videos are made from. Pick products, then make a batch."
      >
        <button type="button" className="button" onClick={() => dialog.current?.showModal()}>
          <Icon name="upload" size={16} />
          Import products
        </button>
      </PageHead>

      <div className="toolbar">
        <fieldset className="segmented" aria-label="Filter by brand">
          <button type="button" aria-pressed={brand === 'all'} onClick={() => setBrand('all')}>
            All brands
          </button>
          {brands.data?.map((b) => (
            <button key={b.id} type="button" aria-pressed={brand === b.slug} onClick={() => setBrand(b.slug)}>
              <i style={{ background: b.accentColor }} />
              {b.name}
            </button>
          ))}
        </fieldset>
        {products.data ? <span className="toolbar-note">{plural(list.length, 'product')}</span> : null}
      </div>

      {products.isError && !products.data ? (
        <Failure
          title="The catalogue did not load"
          error={products.error}
          onRetry={() => products.refetch()}
        />
      ) : products.isSuccess && list.length === 0 ? (
        <Empty title="No products here yet" icon="products">
          <p>Import a CSV or a product page to start making videos.</p>
          <button type="button" className="button primary" onClick={() => dialog.current?.showModal()}>
            <Icon name="upload" size={16} />
            Import products
          </button>
        </Empty>
      ) : (
        <ul className="product-grid">
          {products.isPending ? (
            <Skeletons count={10}>
              {(i) => (
                <li key={i} className="product product-loading">
                  <Skeleton className="product-art" />
                  <div className="product-body">
                    <Skeleton width="45%" height={11} />
                    <Skeleton width="85%" />
                    <Skeleton width="30%" height={18} />
                  </div>
                </li>
              )}
            </Skeletons>
          ) : null}
          {list.map((p) => {
            const isSelected = selected.includes(p.id);
            const saving = p.compareAtCents ? Math.round((1 - p.priceCents / p.compareAtCents) * 100) : 0;
            return (
              <li key={p.id} className="product" data-selected={isSelected || undefined}>
                <button type="button" onClick={() => toggle(p.id)} aria-pressed={isSelected}>
                  <div className="product-art">
                    {p.heroKey ? (
                      <img src={fileUrl(p.heroKey)} alt="" loading="lazy" />
                    ) : (
                      <span>No photo yet</span>
                    )}
                    <span className="check" aria-hidden="true">
                      {isSelected ? <Icon name="check" size={14} /> : null}
                    </span>
                    {saving > 0 ? <span className="product-saving">{saving}% off</span> : null}
                  </div>
                  <div className="product-body">
                    <BrandLine name={p.brand.name} color={p.brand.accentColor} />
                    <strong>{p.title}</strong>
                    <span className="product-price">
                      {price(p.priceCents)}
                      {p.compareAtCents ? <s>{price(p.compareAtCents)}</s> : null}
                    </span>
                    <span className="product-meta">
                      <span>{plural(p.claims.length, 'claim')}</span>
                      <span>{plural(p.items, 'video')}</span>
                      <span>{p.published} live</span>
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected.length > 0 ? (
        <section className="action-bar" aria-label="Selection">
          <span>{plural(selected.length, 'product')} selected</span>
          <button type="button" className="button ghost" onClick={() => setSelected([])}>
            Clear
          </button>
          <button
            type="button"
            className="button primary"
            onClick={() => navigate(`/batches/new?products=${selected.join(',')}`)}
          >
            Make videos
            <Icon name="arrow" size={16} />
          </button>
        </section>
      ) : null}

      <ImportDialog dialog={dialog} />
    </div>
  );
}

function ImportDialog({ dialog }: { dialog: React.RefObject<HTMLDialogElement | null> }) {
  const client = useQueryClient();
  const brands = useBrands();
  const [mode, setMode] = useState<'csv' | 'url'>('csv');
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [url, setUrl] = useState('');
  const [brandSlug, setBrandSlug] = useState('kova-home');
  const [category, setCategory] = useState('home');
  const [result, setResult] = useState<string | null>(null);

  const run = useMutation<{ imported: number; errors: { row: number; error: string }[] } | { title: string }>(
    {
      mutationFn: () =>
        mode === 'csv'
          ? post<{ imported: number; errors: { row: number; error: string }[] }>('/products/import/csv', {
              csv,
            })
          : post<{ title: string }>('/products/import/url', { url, brandSlug, category }),
      onSuccess: (data) => {
        client.invalidateQueries({ queryKey: ['products'] });
        if ('imported' in data) {
          const errors = data.errors.map((e) => `row ${e.row}: ${e.error}`).join('; ');
          setResult(`Imported ${plural(data.imported, 'product')}.${errors ? ` Skipped ${errors}` : ''}`);
        } else setResult(`Imported ${data.title}.`);
      },
    },
  );

  return (
    <dialog ref={dialog} className="dialog" onClose={() => setResult(null)}>
      <form
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          run.mutate();
        }}
      >
        <header>
          <p className="eyebrow">Catalogue</p>
          <h2>Import products</h2>
        </header>
        <fieldset className="segmented" aria-label="Import source">
          <button type="button" aria-pressed={mode === 'csv'} onClick={() => setMode('csv')}>
            Paste CSV
          </button>
          <button type="button" aria-pressed={mode === 'url'} onClick={() => setMode('url')}>
            Product page URL
          </button>
        </fieldset>
        {mode === 'csv' ? (
          <label>
            CSV with a header row. Features and claims are separated by |.
            <textarea rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} spellCheck={false} />
          </label>
        ) : (
          <>
            <label>
              Page URL. Reads schema.org product data or OpenGraph tags.
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
              />
            </label>
            <div className="field-row">
              <label>
                Brand
                <select value={brandSlug} onChange={(e) => setBrandSlug(e.target.value)}>
                  {brands.data?.map((b) => (
                    <option key={b.id} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="fashion">Fashion</option>
                  <option value="beauty">Beauty</option>
                  <option value="home">Home</option>
                </select>
              </label>
            </div>
          </>
        )}
        <ErrorNote error={run.error} />
        {result ? (
          <p className="success">
            <Icon name="check" size={16} />
            {result}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="submit" className="button primary" disabled={run.isPending}>
            {run.isPending ? 'Importing' : 'Import'}
          </button>
          <button type="button" className="button ghost" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
      </form>
    </dialog>
  );
}
