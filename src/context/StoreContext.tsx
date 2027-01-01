'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CustomerLanguage } from './CustomerLanguage';
import Router, { useRouter } from 'next/router';
import type { StorefrontView } from '@/components/storefront/StoreHeader';
import type { ArabicFontId, AttributeLabelCache, Brand, CatalogAttributeFilter, Category, DesignThemeId, FilterState, HeroSlide, Language, Offer, Product, PromoBanner, StoreService, StoreSettings, UseCaseTag } from '@/types/store';
import { DEFAULT_ARABIC_FONT_ID, DEFAULT_THEME_ID, isOfferActive } from '@/utils/storeLogic';
import { DEFAULT_FILTERS, catalogLocation, CATALOG_PAGE_SIZE, catalogHistoryUrl, catalogUrl, lastCatalogPage, type CatalogPagination } from '@/lib/catalog-contract';
import { useCatalogResults } from './useCatalogResults';
import { getPublicProduct, submitCustomerInterest, type CustomerInterestResponse, emptySettings, type StorefrontDataStatus, type StorefrontInitialData } from '@/lib/storefront-api';
import { isRequestableVariant, isVariantFamily, productDetailPath, selectedVariant, type CustomerInterestPayload } from '@/lib/variant-selection';
import { normalizeAttributeSelections } from '@/lib/catalog-attributes';
import { syncDocumentLanguage } from '@/lib/document-language';

type Value = {
  storefrontDataStatus: StorefrontDataStatus; lang: Language; themeId: DesignThemeId; fontId: ArabicFontId; settings: StoreSettings; products: Product[]; catalogProducts: Product[]; catalogPagination: CatalogPagination; catalogAttributeFilters: CatalogAttributeFilter[] | undefined; attributeLabelCache: AttributeLabelCache; catalogIsLoading: boolean; catalogRefreshing: boolean; catalogError: string | null; retryCatalog: () => void; categories: Category[]; brands: Brand[]; useCaseTags: UseCaseTag[]; offers: Offer[]; heroSlides: HeroSlide[]; promoBanners: PromoBanner[]; services: StoreService[]; selectedServiceId: string | 'ALL'; filters: FilterState; selectedProductId: string; requestModalProduct: Product | null; requestModalVariantId: string | null; effectiveNowMs: number; activeOffersCount: number; pendingRequestsCount: number; setSelectedServiceId: (id: string | 'ALL') => void; updateFilters: (next: Partial<FilterState>) => void; resetFilters: () => void; setCatalogPage: (page: number, options?: { syncHistory?: boolean }) => void; setSelectedProductId: (id: string) => void; setRequestModalProduct: (product: Product | null) => void; setRequestModalVariantId: (id: string | null) => void; openRequestForProduct: (product: Product, variantId?: string | null) => void; refreshRequestProduct: (requireVariantSelection?: boolean) => Promise<boolean>; handleToggleLanguage: () => void; handleNavigate: (view: StorefrontView, categoryId?: string, subcategoryId?: string, useCaseId?: string) => void; handleSearchSubmit: (query: string) => void; handleSelectProduct: (productId: string) => void; handleSubmitCustomerRequest: (payload: CustomerInterestPayload) => Promise<CustomerInterestResponse>;
};
const Context = createContext<Value | null>(null);
const same = (a: FilterState, b: FilterState) => JSON.stringify(a) === JSON.stringify(b);

export function StoreProvider({ children, initialData }: { children: React.ReactNode; initialData: StorefrontInitialData }) {
  const router = useRouter();
  const [pendingCatalogUrl, setPendingCatalogUrl] = useState<string | null>(null);
  const [serverTransition, setServerTransition] = useState<string | null>(null);
  const visibleUrl = pendingCatalogUrl ?? router.asPath;
  const { pathname, filters, page: catalogPage } = useMemo(() => catalogLocation(visibleUrl), [visibleUrl]);
  const isCatalog = pathname === '/catalog' || pathname.startsWith('/category/');
  useEffect(() => {
    const inCatalog = (path: string) => /^\/(catalog(?:[?#]|$)|category\/)/.test(path);
    const start = (url: string, { shallow }: { shallow: boolean }) => {
      if (inCatalog(Router.asPath) && inCatalog(url)) {
        setPendingCatalogUrl(url);
        setServerTransition(shallow ? null : url);
      }
    };
    const finish = (url: string) => {
      setPendingCatalogUrl(current => current === url ? null : current);
      setServerTransition(current => current === url ? null : current);
    };
    const fail = (_error: unknown, url: string) => finish(url);
    Router.events.on('routeChangeStart', start);
    Router.events.on('routeChangeComplete', finish);
    Router.events.on('routeChangeError', fail);
    return () => {
      Router.events.off('routeChangeStart', start);
      Router.events.off('routeChangeComplete', finish);
      Router.events.off('routeChangeError', fail);
    };
  }, []);
  const { lang, setLang } = useContext(CustomerLanguage);
  const [selectedServiceId, setSelectedServiceId] = useState<string | 'ALL'>('ALL'), [selectedProductId, setSelectedProductId] = useState(''), [requestModalProduct, setRequestModalProductState] = useState<Product | null>(null), [requestModalVariantId, setRequestModalVariantId] = useState<string | null>(null), [effectiveNowMs, setEffectiveNowMs] = useState(initialData.initialNowMs);
  useEffect(() => {
    const timer = window.setInterval(() => setEffectiveNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => { syncDocumentLanguage(document.documentElement, lang); }, [lang]);
  const catalogRequest = isCatalog ? catalogUrl(filters, catalogPage, CATALOG_PAGE_SIZE) : null;
  const awaitingPage = !!pendingCatalogUrl && (serverTransition === pendingCatalogUrl || pathname !== catalogLocation(router.asPath).pathname);
  const { catalogProducts, catalogPagination, catalogAttributeFilters, attributeLabelCache, catalogIsLoading, catalogRefreshing, catalogError, retryCatalog } =
    useCatalogResults(initialData, catalogRequest, awaitingPage, catalogPage);
  const [previousData, setPreviousData] = useState(initialData);
  if (previousData !== initialData) {
    setPreviousData(initialData);
    setEffectiveNowMs(initialData.initialNowMs);
  }
  const requestContextVersion = useRef(0);
  const settings = initialData.settings ?? emptySettings();
  const navigateCatalog = useCallback((next: FilterState, page: number, target: string, replace = false) => {
    const url = catalogHistoryUrl(next, page, target);
    const shallow = target === catalogLocation(Router.asPath).pathname;
    // Controlled inputs must reflect this action before Next finishes the URL transition.
    if (isCatalog) setPendingCatalogUrl(url);
    const settled = () => setPendingCatalogUrl(current => current === url ? null : current);
    void Router[replace ? 'replace' : 'push'](url, undefined, { shallow, scroll: false }).then(settled, settled);
  }, [isCatalog]);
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
  useEffect(() => {
    if (!isCatalog || catalogIsLoading || catalogError) return;
    const last = lastCatalogPage(catalogPagination);
    if (catalogPagination.page > last) navigateCatalog(filters, last, pathname, true);
  }, [isCatalog, catalogIsLoading, catalogError, catalogPagination, filters, pathname, navigateCatalog]);
  const handleNavigate = useCallback((view: StorefrontView, category?: string, sub?: string, useCase?: string) => {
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
  const value = useMemo<Value>(() => ({ storefrontDataStatus: initialData.status, lang, themeId: DEFAULT_THEME_ID, fontId: DEFAULT_ARABIC_FONT_ID, settings, products: initialData.products, catalogProducts, catalogPagination, catalogAttributeFilters, attributeLabelCache, catalogIsLoading, catalogRefreshing, catalogError, retryCatalog, categories: initialData.categories, brands: initialData.brands, useCaseTags: initialData.useCaseTags, offers: initialData.offers, heroSlides: initialData.heroSlides, promoBanners: initialData.promoBanners, services: initialData.services, selectedServiceId, filters, selectedProductId, requestModalProduct, requestModalVariantId, effectiveNowMs, activeOffersCount: initialData.offers.filter((offer) => isOfferActive(offer, effectiveNowMs)).length, pendingRequestsCount: 0, setSelectedServiceId, updateFilters, resetFilters, setCatalogPage, setSelectedProductId, setRequestModalProduct, setRequestModalVariantId, openRequestForProduct, refreshRequestProduct, handleToggleLanguage: () => setLang(v => v === 'ar' ? 'en' : 'ar'), handleNavigate, handleSearchSubmit, handleSelectProduct, handleSubmitCustomerRequest }), [attributeLabelCache, catalogAttributeFilters, catalogError, catalogIsLoading, catalogRefreshing, catalogPagination, catalogProducts, effectiveNowMs, filters, handleNavigate, handleSearchSubmit, handleSelectProduct, handleSubmitCustomerRequest, initialData, lang, setLang, requestModalProduct, requestModalVariantId, retryCatalog, resetFilters, selectedProductId, selectedServiceId, setCatalogPage, settings, updateFilters, openRequestForProduct, refreshRequestProduct, setRequestModalProduct]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore() { const value = useContext(Context); if (!value) throw new Error('useStore must be used within StoreProvider.'); return value; }
