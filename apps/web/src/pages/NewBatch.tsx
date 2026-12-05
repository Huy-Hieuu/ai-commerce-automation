import { unitCost } from '@aca/core';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { fileUrl, post } from '../api.ts';
import { ErrorNote, PageHead } from '../components.tsx';
import { CHANNEL_LABEL, money, price } from '../format.ts';
import { useCampaigns, useChannels, useProducts, useTemplates } from '../queries.ts';

/** Estimated machine cost of one video from the shared price book (review time is priced separately). */
const PER_VIDEO = unitCost().generationUsd;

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

  return (
    <div className="page page-wide">
      <PageHead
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
        <fieldset className="pick-products">
          <legend>
            Products <span className="muted">{productIds.length} selected</span>
          </legend>
          <ul>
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
                      {p.brand.name}, {price(p.priceCents)}
                    </small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <div className="batch-settings">
          <fieldset>
            <legend>Variants per product</legend>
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
            <legend>Templates</legend>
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
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Channel</legend>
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
                        ? 'Sandbox: checked against channel rules, never posted'
                        : 'Writes a ready-to-post package to storage'}
                    </small>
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
                placeholder={`${productIds.length} products x ${variants} variants`}
                maxLength={120}
              />
            </label>
          </div>

          <div className="batch-total">
            <p>
              <span className="equation">
                {productIds.length} {productIds.length === 1 ? 'product' : 'products'} x {variants}{' '}
                {variants === 1 ? 'variant' : 'variants'}
              </span>
              <strong>{total} videos</strong>
            </p>
            <p className="muted">
              About {money(total * PER_VIDEO)} in model and render cost before review, at list prices.
            </p>
            <ErrorNote error={create.error} />
            <button
              type="submit"
              className="button primary large"
              disabled={total === 0 || templateIds.length === 0 || !channelId || create.isPending}
            >
              {create.isPending ? 'Starting' : `Make ${total} videos`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
