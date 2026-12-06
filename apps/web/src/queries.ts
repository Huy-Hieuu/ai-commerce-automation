import { useQuery } from '@tanstack/react-query';
import {
  api,
  type Batch,
  type Brand,
  type Campaign,
  type Channel,
  type Grouping,
  type ItemDetail,
  type ItemSummary,
  type LibraryAsset,
  type Product,
  type ProfitRow,
  type Summary,
  type Template,
  type ThroughputDay,
} from './api.ts';

/** Live views poll; reference data is cached for the session. */
export const LIVE = 2_000;
const STATIC = { staleTime: 5 * 60_000 };

export const useBrands = () =>
  useQuery({ queryKey: ['brands'], queryFn: () => api<Brand[]>('/brands'), ...STATIC });
export const useChannels = () =>
  useQuery({ queryKey: ['channels'], queryFn: () => api<Channel[]>('/channels'), ...STATIC });
export const useTemplates = () =>
  useQuery({ queryKey: ['templates'], queryFn: () => api<Template[]>('/templates'), ...STATIC });
/** Template ids ("ugc-captions") are for code; people see the template name. */
export function useTemplateName() {
  const templates = useTemplates();
  return (id: string) => templates.data?.find((t) => t.id === id)?.name ?? id;
}
export const useCampaigns = () =>
  useQuery({ queryKey: ['campaigns'], queryFn: () => api<Campaign[]>('/campaigns'), ...STATIC });
export const useProducts = () =>
  useQuery({ queryKey: ['products'], queryFn: () => api<Product[]>('/products'), staleTime: 30_000 });
export const useLibrary = () =>
  useQuery({ queryKey: ['media'], queryFn: () => api<LibraryAsset[]>('/media') });

export function useItems(params: { state?: string; batchId?: string; limit?: number }, live = true) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value != null) search.set(key, String(value));
  return useQuery({
    queryKey: ['items', params],
    queryFn: () => api<ItemSummary[]>(`/items?${search}`),
    refetchInterval: live ? LIVE : false,
  });
}

export const useItem = (id: string | undefined) =>
  useQuery({
    queryKey: ['item', id],
    queryFn: () => api<ItemDetail>(`/items/${id}`),
    enabled: Boolean(id),
    refetchInterval: LIVE,
  });

export const useBatch = (id: string | null) =>
  useQuery({
    queryKey: ['batch', id],
    queryFn: () => api<Batch>(`/batches/${id}`),
    enabled: Boolean(id),
    refetchInterval: LIVE,
  });

/** The rail shows whether the API answers, so a dead backend never looks like an empty pipeline. */
export const useHealth = () =>
  useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ status: string }>('/health'),
    refetchInterval: 10_000,
    retry: 0,
  });

export const useSummary = () =>
  useQuery({
    queryKey: ['summary'],
    queryFn: () => api<Summary>('/analytics/summary'),
    refetchInterval: 10_000,
  });

export const useThroughput = (days: number) =>
  useQuery({
    queryKey: ['throughput', days],
    queryFn: () => api<ThroughputDay[]>(`/analytics/throughput?days=${days}`),
    refetchInterval: 30_000,
  });

export const useProfitability = (by: Grouping) =>
  useQuery({
    queryKey: ['profitability', by],
    queryFn: () => api<ProfitRow[]>(`/analytics/profitability?by=${by}`),
    refetchInterval: 30_000,
  });
