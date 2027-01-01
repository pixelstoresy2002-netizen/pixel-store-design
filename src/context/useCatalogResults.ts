import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AttributeLabelCache, CatalogAttributeFilter, Product } from '@/types/store';
import { mergeAttributeLabels, readAttributeFilters } from '@/lib/catalog-attributes';
import { readCatalogPagination, type CatalogPagination } from '@/lib/catalog-contract';
import { mapApiProduct, type StorefrontInitialData } from '@/lib/storefront-api';
import { canApplyCatalogResponse } from '@/lib/catalog-request-state';
import { beforeOfferChange, freshUntil } from '@/lib/public-freshness';

interface Result {
  products: Product[];
  pagination: CatalogPagination;
  metadata?: CatalogAttributeFilter[];
}

const empty: Product[] = [];
const emptyPagination = { page: 1, limit: 20, total: 0, totalPages: 0 };
function seed(data: StorefrontInitialData): Result {
  return { products: data.catalogProducts ?? empty, pagination: data.catalogPagination ?? emptyPagination, metadata: data.catalogAttributeFilters };
}

export function useCatalogResults(data: StorefrontInitialData, requestedUrl: string | null, awaitingPage: boolean, page: number) {
  const [cache] = useState(() => new Map<string, { result: Result; until: number }>());
  const [retry, setRetry] = useState(0);
  const [snapshot, setSnapshot] = useState(() => ({
    data, url: data.catalogKey ? requestedUrl : null, result: seed(data), error: null as string | null,
  }));
  const supportsAttributes = snapshot.data === data ? snapshot.result.metadata !== undefined : data.catalogAttributeFilters !== undefined;
  const url = useMemo(() => {
    if (!requestedUrl || supportsAttributes) return requestedUrl;
    const query = new URL(requestedUrl);
    query.searchParams.delete('attribute');
    return query.href;
  }, [requestedUrl, supportsAttributes]);
  const matchesSeed = !!url && new URL(url).search.slice(1) === data.catalogKey;
  const [labels, setLabels] = useState<AttributeLabelCache>(() => mergeAttributeLabels({}, data.catalogAttributeFilters ?? []));
  const [initial, setInitial] = useState(true);
  const [previousUrl, setPreviousUrl] = useState(url);
  if (previousUrl !== url) {
    setPreviousUrl(url);
    setSnapshot(previous => ({ ...previous, url: null, error: null }));
  }
  if (snapshot.data !== data) {
    setSnapshot({ data, url: matchesSeed ? url : null, result: seed(data), error: null });
    setLabels(mergeAttributeLabels({}, data.catalogAttributeFilters ?? []));
    setInitial(true);
    setRetry(0);
  }
  // Leaving the SSR query invalidates that seed for future history visits.
  if (initial && url && !matchesSeed) setInitial(false);
  const fromServer = initial && !retry && data.status === 'ready' && matchesSeed;
  const sequence = useRef(0);
  const [refreshingKey, setRefreshingKey] = useState<string | null>(null);
  const lastRequest = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!url || awaitingPage || fromServer) return;
    const version = ++sequence.current;
    setRefreshingKey(null);
    const hit = cache.get(url);
    if (hit && hit.until > Date.now()) {
      setSnapshot({ data, url, result: hit.result, error: null });
      setLabels(previous => mergeAttributeLabels(previous, hit.result.metadata ?? []));
      if (hit.until - Date.now() > 1500) return;
      setRefreshingKey(url);
    }
    cache.delete(url);
    const controller = new AbortController();
    const expiry = hit && hit.until > Date.now() ? window.setTimeout(() => {
      setSnapshot(previous => ({ ...previous, url: null }));
      setRefreshingKey(null);
    }, hit.until - Date.now()) : undefined;
    const start = Date.now();
    async function read(key: string) {
      try {
        const response = await fetch(key, { signal: controller.signal, cache: hit ? 'no-cache' : 'default', headers: { accept: 'application/json' } });
        const body = await response.json();
        const pagination = readCatalogPagination(body.data?.pagination);
        if (!response.ok || !Array.isArray(body.data?.items) || !pagination) throw new Error('Catalog unavailable');
        if (!canApplyCatalogResponse(version, sequence.current, controller.signal.aborted)) return;
        const result: Result = { products: body.data.items.map(mapApiProduct), pagination, metadata: readAttributeFilters(body.data.attributeFilters) };
        const until = beforeOfferChange(freshUntil(response.headers, start), data.offers, start);
        if (until > Date.now()) {
          cache.set(key, { result, until });
          if (cache.size > 24) cache.delete(cache.keys().next().value!);
        }
        setSnapshot({ data, url: key, result, error: null });
        setLabels(previous => mergeAttributeLabels(previous, result.metadata ?? []));
      } catch {
        if (canApplyCatalogResponse(version, sequence.current, controller.signal.aborted)) setSnapshot(previous => ({ ...previous, data, url: key, error: 'Catalog unavailable' }));
      } finally {
        window.clearTimeout(expiry);
        if (!controller.signal.aborted) setRefreshingKey(null);
      }
    }
    const nextQuery = new URL(url);
    const previousQuery = lastRequest.current ? new URL(lastRequest.current) : null;
    lastRequest.current = url;
    const search = nextQuery.searchParams.get('q');
    const changedSearch = previousQuery?.searchParams.get('q') !== search;
    previousQuery?.searchParams.delete('q');
    nextQuery.searchParams.delete('q');
    const typing = changedSearch && !!search && (!previousQuery || nextQuery.href === previousQuery.href);
    const timer = typing ? window.setTimeout(() => void read(url), 180) : undefined;
    if (!typing) void read(url);
    return () => {
      window.clearTimeout(expiry);
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [data, url, awaitingPage, fromServer, cache, retry]);

  const retryCatalog = useCallback(() => {
    setSnapshot(previous => ({ ...previous, url: null, error: null }));
    if (url) cache.delete(url);
    setRetry(n => n + 1);
  }, [url, cache]);
  const result = !awaitingPage && (snapshot.url === url && !snapshot.error ? snapshot.result : undefined);
  const error = snapshot.url === url ? snapshot.error : null;
  const catalogPagination = useMemo(() => result ? result.pagination : { ...snapshot.result.pagination, page }, [page, result, snapshot.result.pagination]);
  return {
    catalogProducts: result ? result.products : empty, catalogPagination,
    catalogAttributeFilters: result ? result.metadata : snapshot.result.metadata, attributeLabelCache: labels,
    catalogRefreshing: !!url && url === refreshingKey,
    catalogIsLoading: !!url && !result && !error, catalogError: error, retryCatalog,
  };
}
