'use client';

import React, { Suspense, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { CatalogPage } from '../../../../components/storefront/CatalogPage';
import { StorefrontShell } from '../../../../components/storefront/StorefrontShell';
import { DEFAULT_FILTERS, useStore } from '../../../../context/StoreContext';
import { catalogHistoryUrl, filtersFromCatalogSearchParams, pageFromCatalogSearchParams } from '../../../../lib/catalog-contract';
import { FilterState } from '../../../../types/store';

function SubcategoryContent() {
  const params = useParams<{ categoryId: string; subcategoryId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const routeCategoryId = decodeURIComponent(params.categoryId ?? 'ALL');
  const routeSubcategoryId = decodeURIComponent(params.subcategoryId ?? 'ALL');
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
      subcategoryId: routeSubcategoryId,
    }, pageFromCatalogSearchParams(params));
  }, [routeCategoryId, routeSubcategoryId, search, restoreCatalogUrl]);

  const effectiveFilters: FilterState =
    filters.categoryId === routeCategoryId &&
    filters.subcategoryId === routeSubcategoryId
      ? filters
      : {
          ...filters,
          categoryId: routeCategoryId,
          subcategoryId: routeSubcategoryId,
        };

  const handleSubcategoryFilterUpdate = (next: Partial<FilterState>) => {
    const merged = { ...effectiveFilters, ...next };
    updateFilters(next);
    const targetPath = merged.categoryId === 'ALL' ? '/catalog'
      : merged.subcategoryId === 'ALL'
        ? `/category/${encodeURIComponent(merged.categoryId)}`
        : `/category/${encodeURIComponent(merged.categoryId)}/${encodeURIComponent(merged.subcategoryId)}`;
    const target = catalogHistoryUrl(merged, 1, targetPath);
    if (targetPath === `/category/${encodeURIComponent(routeCategoryId)}/${encodeURIComponent(routeSubcategoryId)}`) window.history.pushState(null, '', target);
    else router.push(target);
  };

  const handleSubcategoryResetFilters = () => {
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
        onUpdateFilters={handleSubcategoryFilterUpdate}
        onResetFilters={handleSubcategoryResetFilters}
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

export default function SubcategoryRoutePage() {
  return (
    <Suspense fallback={null}>
      <SubcategoryContent />
    </Suspense>
  );
}
