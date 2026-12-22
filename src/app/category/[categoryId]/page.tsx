'use client';

import React, { Suspense, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { CatalogPage } from '../../../components/storefront/CatalogPage';
import { StorefrontShell } from '../../../components/storefront/StorefrontShell';
import { DEFAULT_FILTERS, useStore } from '../../../context/StoreContext';
import { catalogHistoryUrl, filtersFromCatalogSearchParams, pageFromCatalogSearchParams } from '../../../lib/catalog-contract';
import { FilterState } from '../../../types/store';

function CategoryContent() {
  const params = useParams<{ categoryId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const routeCategoryId = decodeURIComponent(params.categoryId ?? 'ALL');
  const search = searchParams.toString();

  const {
    lang,
    themeId,
    catalogProducts,
    catalogPagination,
    catalogAttributeFilters,
    attributeLabelCache,
    catalogIsLoading,
    catalogError,
    retryCatalog,
    categories,
    brands,
    useCaseTags,
    offers,
    settings,
    effectiveNowMs,
    filters,
    restoreCatalogUrl,
    updateFilters,
    resetFilters,
    setCatalogPage,
    handleNavigate,
    handleSelectProduct,
    setRequestModalProduct,
  } = useStore();

  useEffect(() => {
    const params = new URLSearchParams(search);
    restoreCatalogUrl({
      ...filtersFromCatalogSearchParams(params, DEFAULT_FILTERS),
      categoryId: routeCategoryId,
      subcategoryId: 'ALL',
    }, pageFromCatalogSearchParams(params));
  }, [routeCategoryId, search, restoreCatalogUrl]);

  // Ensure initial render before useEffect uses the URL categoryId and clears subcategoryId
  const effectiveFilters: FilterState = {
    ...filters,
    categoryId: routeCategoryId,
    subcategoryId: 'ALL',
  };

  const handleCategoryFilterUpdate = (next: Partial<FilterState>) => {
    const merged = { ...effectiveFilters, ...next };
    updateFilters(next);
    const targetPath = merged.categoryId === 'ALL' ? '/catalog'
      : merged.subcategoryId !== 'ALL'
        ? `/category/${encodeURIComponent(merged.categoryId)}/${encodeURIComponent(merged.subcategoryId)}`
        : `/category/${encodeURIComponent(merged.categoryId)}`;
    const target = catalogHistoryUrl(merged, 1, targetPath);
    if (targetPath === `/category/${encodeURIComponent(routeCategoryId)}`) window.history.pushState(null, '', target);
    else router.push(target);
  };

  const handleCategoryResetFilters = () => {
    resetFilters();
    router.push('/catalog');
  };

  return (
    <StorefrontShell
      currentView="category"
      activeCategoryId={effectiveFilters.categoryId}
    >
      <CatalogPage
        mode="category"
        lang={lang}
        themeId={themeId}
        products={catalogProducts}
        categories={categories}
        brands={brands}
        useCaseTags={useCaseTags}
        offers={offers}
        usdToSypRate={settings.usdToSypRate}
        nowMs={effectiveNowMs}
        filters={effectiveFilters}
        onUpdateFilters={handleCategoryFilterUpdate}
        onResetFilters={handleCategoryResetFilters}
        onNavigate={handleNavigate}
        onSelectProduct={handleSelectProduct}
        onRequestProduct={(prod) => setRequestModalProduct(prod)}
        remoteCatalog
        catalogPagination={catalogPagination}
        catalogAttributeFilters={catalogAttributeFilters}
        attributeLabelCache={attributeLabelCache}
        catalogIsLoading={catalogIsLoading}
        catalogError={catalogError}
        onRetryCatalog={retryCatalog}
        onCatalogPageChange={setCatalogPage}
      />
    </StorefrontShell>
  );
}

export default function CategoryRoutePage() {
  return (
    <Suspense fallback={null}>
      <CategoryContent />
    </Suspense>
  );
}
