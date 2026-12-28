'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CustomerLanguage } from './CustomerLanguage';
import Router, { useRouter } from 'next/router';
import type { StorefrontView } from '@/components/storefront/StoreHeader';
import type { ArabicFontId, AttributeLabelCache, Brand, CatalogAttributeFilter, Category, DesignThemeId, FilterState, HeroSlide, Language, Offer, Product, PromoBanner, StoreService, StoreSettings, UseCaseTag } from '@/types/store';
import { DEFAULT_ARABIC_FONT_ID, DEFAULT_THEME_ID, isOfferActive } from '@/utils/storeLogic';
import { DEFAULT_FILTERS, catalogLocation, CATALOG_PAGE_SIZE, catalogHistoryUrl, catalogUrl, lastCatalogPage, readCatalogPagination, type CatalogPagination } from '@/lib/catalog-contract';
import { canApplyCatalogResponse } from '@/lib/catalog-request-state';
import { getPublicProduct, mapApiProduct, submitCustomerInterest, type CustomerInterestResponse, emptySettings, type StorefrontDataStatus, type StorefrontInitialData } from '@/lib/storefront-api';
import { isRequestableVariant, isVariantFamily, productDetailPath, selectedVariant, type CustomerInterestPayload } from '@/lib/variant-selection';
import { mergeAttributeLabels, normalizeAttributeSelections, readAttributeFilters } from '@/lib/catalog-attributes';
import { syncDocumentLanguage } from '@/lib/document-language';

type Value = {
  storefrontDataStatus: StorefrontDataStatus; lang: Language; themeId: DesignThemeId; fontId: ArabicFontId; settings: StoreSettings; products: Product[]; catalogProducts: Product[]; catalogPagination: CatalogPagination; catalogAttributeFilters: CatalogAttributeFilter[] | undefined; attributeLabelCache: AttributeLabelCache; catalogIsLoading: boolean; catalogError: string | null; retryCatalog: () => void; categories: Category[]; brands: Brand[]; useCaseTags: UseCaseTag[]; offers: Offer[]; heroSlides: HeroSlide[]; promoBanners: PromoBanner[]; services: StoreService[]; selectedServiceId: string | 'ALL'; filters: FilterState; selectedProductId: string; requestModalProduct: Product | null; requestModalVariantId: string | null; effectiveNowMs: number; activeOffersCount: number; pendingRequestsCount: number; setSelectedServiceId: (id: string | 'ALL') => void; updateFilters: (next: Partial<FilterState>) => void; resetFilters: () => void; setCatalogPage: (page: number, options?: { syncHistory?: boolean }) => void; setSelectedProductId: (id: string) => void; setRequestModalProduct: (product: Product | null) => void; setRequestModalVariantId: (id: string | null) => void; openRequestForProduct: (product: Product, variantId?: string | null) => void; refreshRequestProduct: (requireVariantSelection?: boolean) => Promise<boolean>; handleToggleLanguage: () => void; handleNavigate: (view: StorefrontView, categoryId?: string, subcategoryId?: string, useCaseId?: string) => void; handleSearchSubmit: (query: string) => void; handleSelectProduct: (productId: string) => void; handleSubmitCustomerRequest: (payload: CustomerInterestPayload) => Promise<CustomerInterestResponse>;
};
const Context = createContext<Value | null>(null);
const same = (a: FilterState, b: FilterState) => JSON.stringify(a) === JSON.stringify(b);

export function StoreProvider({ children, initialData }: { children: React.ReactNode; initialData: StorefrontInitialData }) {
  const router = useRouter();
  const [pendingCatalogUrl, setPendingCatalogUrl] = useState<string | null>(null);
  const visibleUrl = pendingCatalogUrl ?? router.asPath;
  const { pathname, filters, page: catalogPage } = useMemo(() => catalogLocation(visibleUrl), [visibleUrl]);
  const isCatalog = pathname === '/catalog' || pathname.startsWith('/category/');
  const { lang, setLang } = useContext(CustomerLanguage);
  const [catalogProducts, setCatalogProducts] = useState(initialData.catalogProducts ?? initialData.products), [catalogPagination, setCatalogPagination] = useState<CatalogPagination>(initialData.catalogPagination ?? { page: 1, limit: CATALOG_PAGE_SIZE, total: initialData.products.length, totalPages: Math.ceil(initialData.products.length / CATALOG_PAGE_SIZE) }), [catalogIsLoading, setCatalogIsLoading] = useState(false), [catalogError, setCatalogError] = useState<string | null>(null), [retry, setRetry] = useState(0), [selectedServiceId, setSelectedServiceId] = useState<string | 'ALL'>('ALL'), [selectedProductId, setSelectedProductId] = useState(''), [requestModalProduct, setRequestModalProductState] = useState<Product | null>(null), [requestModalVariantId, setRequestModalVariantId] = useState<string | null>(null), [effectiveNowMs, setEffectiveNowMs] = useState(initialData.initialNowMs);
  useEffect(() => {
    const timer = window.setInterval(() => setEffectiveNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [catalogAttributeFilters, setCatalogAttributeFilters] = useState(initialData.catalogAttributeFilters);
  const [attributeLabelCache, setAttributeLabelCache] = useState<AttributeLabelCache>(() => mergeAttributeLabels({}, initialData.catalogAttributeFilters ?? []));
  useEffect(() => {
    syncDocumentLanguage(document.documentElement, lang);
  }, [lang]);
  const attributeSupported = catalogAttributeFilters !== undefined;
  const initialSnapshot = useRef<StorefrontInitialData | null>(null);
  const lastUrl = useRef<string | null>(null), sequence = useRef(0);
  const [previousData, setPreviousData] = useState(initialData);
  if (previousData !== initialData) {
    setPreviousData(initialData);
    setCatalogProducts(initialData.catalogProducts ?? []);
    setCatalogPagination(initialData.catalogPagination ?? { page: 1, limit: CATALOG_PAGE_SIZE, total: 0, totalPages: 0 });
    setCatalogAttributeFilters(initialData.catalogAttributeFilters);
    setAttributeLabelCache(mergeAttributeLabels({}, initialData.catalogAttributeFilters ?? []));
    setCatalogError(null);
    setCatalogIsLoading(false);
    setEffectiveNowMs(initialData.initialNowMs);
  }
  const requestContextVersion = useRef(0);
  const settings = initialData.settings ?? emptySettings();
  const navigateCatalog = useCallback((next: FilterState, page: number, target: string, replace = false) => {
    const url = catalogHistoryUrl(next, page, target);
    const shallow = target === catalogLocation(Router.asPath).pathname;
    // Controlled inputs must reflect this action before Next finishes the URL transition.
    if (shallow) setPendingCatalogUrl(url);
    const settled = () => setPendingCatalogUrl(current => current === url ? null : current);
    void Router[replace ? 'replace' : 'push'](url, undefined, { shallow, scroll: false }).then(settled, settled);
  }, []);
  const updateFilters = useCallback((change: Partial<FilterState>) => {
    const next = { ...filters, ...change, attributeSelections: normalizeAttributeSelections(change.attributeSelections ?? filters.attributeSelections) };
    if (same(next, filters)) return;
    let target = '/catalog';
    if (pathname.startsWith('/category/') && next.categoryId !== 'ALL') {
      target = '/category/' + encodeURIComponent(next.categoryId);
      if (next.subcategoryId !== 'ALL') target += '/' + encodeURIComponent(next.subcategoryId);
    }
    navigateCatalog(next, 1, target);
  }, [filters, pathname, navigateCatalog]);
  const resetFilters = useCallback(() => navigateCatalog(DEFAULT_FILTERS, 1, '/catalog'), [navigateCatalog]);
  const setCatalogPage = useCallback((page: number) => navigateCatalog(filters, Math.max(1, Math.trunc(page) || 1), pathname), [filters, navigateCatalog, pathname]);
  const retryCatalog = useCallback(() => { lastUrl.current = null; setRetry((v) => v + 1); }, []);
  useEffect(() => {
    if (!isCatalog) return;
    const url = catalogUrl(filters, catalogPage, CATALOG_PAGE_SIZE, attributeSupported);
    if (initialSnapshot.current !== initialData) {
      initialSnapshot.current = initialData;
      lastUrl.current = null;
      if (initialData.status === 'ready' && initialData.catalogKey === new URL(url).search.slice(1)) {
        lastUrl.current = url;
        return;
      }
    }
    if (url === lastUrl.current) return;
    lastUrl.current = url;
    const controller = new AbortController();
    const current = ++sequence.current;
    setCatalogIsLoading(true);
    setCatalogError(null);
    let settled = false;
    void fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
      .then(async (response) => {
        const body = await response.json() as { data?: { items?: Product[]; pagination?: CatalogPagination; attributeFilters?: unknown }; error?: { message?: string } };
        const pagination = readCatalogPagination(body.data?.pagination);
        if (!response.ok || !Array.isArray(body.data?.items) || !pagination) {
          throw new Error(body.error?.message || 'Catalog data is temporarily unavailable.');
        }
        if (!canApplyCatalogResponse(current, sequence.current, controller.signal.aborted)) return;
        const metadata = readAttributeFilters(body.data.attributeFilters);
        setCatalogAttributeFilters(metadata);
        if (metadata) setAttributeLabelCache((cache) => mergeAttributeLabels(cache, metadata));
        if (!metadata && attributeSupported && filters.attributeSelections.length > 0) {
          lastUrl.current = catalogUrl(filters, catalogPage, CATALOG_PAGE_SIZE, false);
        }
        const lastValidPage = lastCatalogPage(pagination);
        if (pagination.page > lastValidPage) {
          navigateCatalog(filters, lastValidPage, pathname, true);
          return;
        }
        setCatalogProducts(body.data.items.map(mapApiProduct));
        setCatalogPagination(pagination);
      })
      .catch((error) => {
        if (canApplyCatalogResponse(current, sequence.current, controller.signal.aborted)) {
          setCatalogError(error instanceof Error ? error.message : 'Catalog data is temporarily unavailable.');
        }
      })
      .finally(() => {
        settled = true;
        if (canApplyCatalogResponse(current, sequence.current, controller.signal.aborted)) setCatalogIsLoading(false);
      });
    return () => {
      controller.abort();
      if (!settled && lastUrl.current === url) lastUrl.current = null;
    };
  }, [attributeSupported, catalogPage, filters, initialData, isCatalog, navigateCatalog, pathname, retry]);
  const handleNavigate = useCallback((view: StorefrontView, category?: string, sub?: string, useCase?: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (view === 'home') return Router.push('/');
    if (view === 'services') {
      const target = category ?? 'ALL';
      setSelectedServiceId(target);
      return Router.push(target === 'ALL' ? '/services' : '/services/' + encodeURIComponent(target));
    }
    if (view === 'shop' || view === 'category') {
      const cat = category ?? 'ALL';
      const child = view === 'category' ? sub ?? 'ALL' : 'ALL';
      const next = { ...DEFAULT_FILTERS, categoryId: cat, subcategoryId: child,
        useCaseId: view === 'category' ? useCase ?? 'ALL' : 'ALL',
        onlyBestSellers: view === 'shop' && sub === 'BEST_SELLERS',
        onlyNewArrivals: view === 'shop' && sub === 'NEW_ARRIVALS' };
      const path = cat === 'ALL' ? '/catalog' : child === 'ALL'
        ? '/category/' + encodeURIComponent(cat)
        : '/category/' + encodeURIComponent(cat) + '/' + encodeURIComponent(child);
      return Router.push(catalogHistoryUrl(next, 1, path));
    }
    Router.push(view === 'offers' ? '/offers' : '/contact');
  }, []);
  const handleSearchSubmit = useCallback((query: string) => {
    const next = { ...filters, searchQuery: query };
    if (isCatalog || query.trim()) navigateCatalog(next, 1, '/catalog');
  }, [filters, isCatalog, navigateCatalog]);
  const handleSelectProduct = useCallback((id: string) => { const product = [...catalogProducts, ...initialData.products].find((item) => item.id === id); setSelectedProductId(id); Router.push('/products/' + encodeURIComponent(product?.slug ?? id)); }, [catalogProducts, initialData.products]);
  const openRequestForProduct = useCallback((product: Product, variantId?: string | null) => {
    const variant = selectedVariant(product, variantId);
    if (isVariantFamily(product) && (!variant || !isRequestableVariant(variant))) {
      Router.push(productDetailPath(product));
      return;
    }
    requestContextVersion.current += 1;
    setRequestModalVariantId(isVariantFamily(product) ? variantId ?? null : null);
    setRequestModalProductState(product);
  }, []);
  const setRequestModalProduct = useCallback((product: Product | null) => {
    if (product) openRequestForProduct(product);
    else { requestContextVersion.current += 1; setRequestModalProductState(null); setRequestModalVariantId(null); }
  }, [openRequestForProduct]);
  const refreshRequestProduct = useCallback(async (requireVariantSelection = false) => {
    if (!requestModalProduct) return false;
    const version = ++requestContextVersion.current;
    try {
      const fresh = await getPublicProduct(requestModalProduct.slug ?? requestModalProduct.id);
      if (version !== requestContextVersion.current) return false;
      if (fresh.id !== requestModalProduct.id || ((requireVariantSelection || isVariantFamily(requestModalProduct)) && fresh.variantSelection?.enabled !== true)) return false;
      setRequestModalProductState(fresh);
      setRequestModalVariantId(null);
      if (pathname.startsWith('/products/')) void router.replace(router.asPath, undefined, { scroll: false });
      return true;
    } catch { return false; }
  }, [requestModalProduct, pathname, router]);
  const handleSubmitCustomerRequest = useCallback((payload: CustomerInterestPayload) => submitCustomerInterest(payload), []);
  const value = useMemo<Value>(() => ({ storefrontDataStatus: initialData.status, lang, themeId: DEFAULT_THEME_ID, fontId: DEFAULT_ARABIC_FONT_ID, settings, products: initialData.products, catalogProducts, catalogPagination, catalogAttributeFilters, attributeLabelCache, catalogIsLoading, catalogError, retryCatalog, categories: initialData.categories, brands: initialData.brands, useCaseTags: initialData.useCaseTags, offers: initialData.offers, heroSlides: initialData.heroSlides, promoBanners: initialData.promoBanners, services: initialData.services, selectedServiceId, filters, selectedProductId, requestModalProduct, requestModalVariantId, effectiveNowMs, activeOffersCount: initialData.offers.filter((offer) => isOfferActive(offer, effectiveNowMs)).length, pendingRequestsCount: 0, setSelectedServiceId, updateFilters, resetFilters, setCatalogPage, setSelectedProductId, setRequestModalProduct, setRequestModalVariantId, openRequestForProduct, refreshRequestProduct, handleToggleLanguage: () => setLang(v => v === 'ar' ? 'en' : 'ar'), handleNavigate, handleSearchSubmit, handleSelectProduct, handleSubmitCustomerRequest }), [attributeLabelCache, catalogAttributeFilters, catalogError, catalogIsLoading, catalogPagination, catalogProducts, effectiveNowMs, filters, handleNavigate, handleSearchSubmit, handleSelectProduct, handleSubmitCustomerRequest, initialData, lang, setLang, requestModalProduct, requestModalVariantId, retryCatalog, resetFilters, selectedProductId, selectedServiceId, setCatalogPage, settings, updateFilters, openRequestForProduct, refreshRequestProduct, setRequestModalProduct]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore() { const value = useContext(Context); if (!value) throw new Error('useStore must be used within StoreProvider.'); return value; }
