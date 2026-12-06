import { unitCost } from '@aca/core';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { fileUrl, post } from '../api.ts';
import { ErrorNote, Failure, PageHead, Skeleton, Skeletons } from '../components.tsx';
import { CHANNEL_LABEL, count, money, plural, price } from '../format.ts';
import { Icon } from '../icons.tsx';
import { useCampaigns, useChannels, useProducts, useTemplates } from '../queries.ts';

/** Estimated cost of one video from the shared price book: machines first, then a reviewer's time. */
const UNIT = unitCost();

export function NewBatch() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const products = useProducts();
  const templates = useTemplates();
  const channels = useChannels();
  const campaigns = useCampaigns();

  const [productIds, setProductIds] = useState<string[]>(
    () => params.get('products')?.split(',').filter(Boolean) ?? [],
  );
  const [variants, setVariants] = useState(4);
  const [templateIds, setTemplateIds] = useState<string[]>([]);
  const [channelId, setChannelId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [name, setName] = useState('');

  useEffect(() => {
    if (templates.data && templateIds.length === 0) setTemplateIds(templates.data.map((t) => t.id));
  }, [templates.data, templateIds.length]);
  useEffect(() => {
    if (channels.data && !channelId)
      setChannelId(channels.data.find((c) => c.kind === 'tiktok_shop')?.id ?? channels.data[0]!.id);
  }, [channels.data, channelId]);

  const total = productIds.length * variants;
  const create = useMutation({
    mutationFn: () =>
      post<{ batch: { id: string }; itemCount: number }>('/batches', {
        productIds,
        variantsPerProduct: variants,
        templateIds,
        channelId,
        campaignId: campaignId || null,
        name: name.trim() || undefined,
        requestedBy: 'console',
      }),
    onSuccess: (result) => navigate(`/?batch=${result.batch.id}`),
  });

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  const allIds = products.data?.map((p) => p.id) ?? [];
  const allPicked = allIds.length > 0 && productIds.length === allIds.length;

  if (products.isError && !products.data) {
    return (
      <div className="page">
        <PageHead eyebrow="Produce" title="New batch" />
        <Failure
          title="The catalogue did not load"
          error={products.error}
          onRetry={() => products.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="page page-wide">
      <PageHead
        eyebrow="Produce"
        title="New batch"
        lede="Every selected product gets one video per variant. Templates rotate across variants."
      />
      <form
        className="batch-grid"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <fieldset className="panel pick-products">
          <legend>
            <span className="step">1</span>
            Products
            <button
              type="button"
              className="link"
              onClick={() => setProductIds(allPicked ? [] : allIds)}
              disabled={allIds.length === 0}
            >
              {allPicked ? 'Clear' : 'Select all'}
            </button>
          </legend>
          <ul>
            {products.isPending ? (
              <Skeletons count={8}>
                {(i) => (
                  <li key={i} className="pick-loading">
                    <Skeleton width={16} height={16} radius={4} />
                    <Skeleton width={40} height={40} radius={7} />
                    <Skeleton width="60%" />
                  </li>
                )}
              </Skeletons>
            ) : null}
            {products.data?.map((p) => (
              <li key={p.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={productIds.includes(p.id)}
                    onChange={() => setProductIds(toggle(productIds, p.id))}
                  />
                  {p.heroKey ? (
                    <img src={fileUrl(p.heroKey)} alt="" loading="lazy" />
                  ) : (
                    <span className="no-art" />
                  )}
                  <span>
                    <strong>{p.title}</strong>
                    <small>
                      {p.brand.name} · {price(p.priceCents)}
                    </small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {products.isSuccess && products.data.length === 0 ? (
            <p className="muted">
              The catalogue is empty. <Link to="/products">Import products</Link> first.
            </p>
          ) : null}
        </fieldset>

        <div className="panel batch-settings">
          <fieldset>
            <legend>
              <span className="step">2</span>
              Variants per product
            </legend>
            <div className="variant-picker">
              <input
                type="range"
                min={1}
                max={10}
                value={variants}
                onChange={(e) => setVariants(Number(e.target.value))}
                aria-label="Variants per product"
              />
              <output>{variants}</output>
            </div>
          </fieldset>

          <fieldset>
            <legend>
              <span className="step">3</span>
              Templates
            </legend>
            <div className="option-cards">
              {templates.data?.map((t) => (
                <label key={t.id} className="option-card">
                  <input
                    type="checkbox"
                    checked={templateIds.includes(t.id)}
                    onChange={() => setTemplateIds(toggle(templateIds, t.id))}
                  />
                  <span>
                    <strong>{t.name}</strong>
                    <small>{t.description}</small>
                    <em>{t.tone}</em>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>
              <span className="step">4</span>
              Channel
            </legend>
            <div className="option-cards">
              {channels.data?.map((c) => (
                <label key={c.id} className="option-card">
                  <input
                    type="radio"
                    name="channel"
                    checked={channelId === c.id}
                    onChange={() => setChannelId(c.id)}
                  />
                  <span>
                    <strong>{CHANNEL_LABEL[c.kind] ?? c.name}</strong>
                    <small>
                      {c.sandbox
                        ? 'Checked against channel rules, never posted'
                        : 'Writes a ready-to-post package to storage'}
                    </small>
                    <em>{c.sandbox ? 'Sandbox' : 'Live'}</em>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field-row">
            <label>
              Campaign
              <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                <option value="">None</option>
                {campaigns.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Batch name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`${plural(productIds.length, 'product')} x ${plural(variants, 'variant')}`}
                maxLength={120}
              />
            </label>
          </div>
        </div>

        <aside className="panel batch-total" aria-label="Batch summary">
          <p className="eyebrow">This batch</p>
          <p className="equation">
            <span>
              <b>{count(productIds.length)}</b>
              {productIds.length === 1 ? 'product' : 'products'}
            </span>
            <i aria-hidden="true">x</i>
            <span>
              <b>{variants}</b>
              {variants === 1 ? 'variant' : 'variants'}
            </span>
          </p>
          <p className="batch-count">
            <strong>{count(total)}</strong>
            {total === 1 ? 'video' : 'videos'}
          </p>
          <dl className="ledger">
            <div>
              <dt>Models and render</dt>
              <dd>{money(total * UNIT.generationUsd)}</dd>
            </div>
            <div>
              <dt>Review time</dt>
              <dd>{money(total * UNIT.reviewUsd)}</dd>
            </div>
            <div>
              <dt>Estimate, at list prices</dt>
              <dd>{money(total * (UNIT.generationUsd + UNIT.reviewUsd))}</dd>
            </div>
          </dl>
          <ErrorNote error={create.error} />
          <button
            type="submit"
            className="button primary large"
            disabled={total === 0 || templateIds.length === 0 || !channelId || create.isPending}
          >
            {create.isPending ? 'Starting' : `Make ${plural(total, 'video')}`}
            <Icon name="arrow" size={16} />
          </button>
          <p className="muted small">
            {total === 0
              ? 'Pick at least one product to start.'
              : 'Nothing is published until a person approves it.'}
          </p>
        </aside>
      </form>
    </div>
  );
}
