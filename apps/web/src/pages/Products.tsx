import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { fileUrl, post } from '../api.ts';
import { ErrorNote, PageHead } from '../components.tsx';
import { price } from '../format.ts';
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
      <PageHead title="Products" lede="The catalogue videos are made from. Pick products, then make a batch.">
        <button type="button" className="button" onClick={() => dialog.current?.showModal()}>
          Import products
        </button>
      </PageHead>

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

      <ul className="product-grid">
        {list.map((p) => {
          const isSelected = selected.includes(p.id);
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
                    {isSelected ? '✓' : ''}
                  </span>
                </div>
                <div className="product-body">
                  <span className="brand-line">
                    <i style={{ background: p.brand.accentColor }} />
                    {p.brand.name}
                  </span>
                  <strong>{p.title}</strong>
                  <span className="product-price">
                    {price(p.priceCents)}
                    {p.compareAtCents ? <s>{price(p.compareAtCents)}</s> : null}
                  </span>
                  <span className="muted small">
                    {p.claims.length} approved claims. {p.items} videos, {p.published} published.
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {selected.length > 0 ? (
        <section className="action-bar" aria-label="Selection">
          <span>
            {selected.length} {selected.length === 1 ? 'product' : 'products'} selected
          </span>
          <button type="button" className="button ghost" onClick={() => setSelected([])}>
            Clear
          </button>
          <button
            type="button"
            className="button primary"
            onClick={() => navigate(`/batches/new?products=${selected.join(',')}`)}
          >
            Make videos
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
          setResult(
            `Imported ${data.imported} ${data.imported === 1 ? 'product' : 'products'}.${errors ? ` Skipped ${errors}` : ''}`,
          );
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
        <h2>Import products</h2>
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
        {result ? <p className="success">{result}</p> : null}
        <div className="form-actions">
          <button type="submit" className="button primary" disabled={run.isPending}>
            Import
          </button>
          <button type="button" className="button ghost" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
      </form>
    </dialog>
  );
}
