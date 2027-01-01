import { storefrontPage } from '@/lib/storefront-page';
import React from 'react';
import { useRouter } from 'next/router';
import { CatalogPage } from '@/components/storefront/CatalogPage';
import { useStore } from '@/context/StoreContext';

function CatalogContent() {
  const category = useRouter().pathname.startsWith('/category/');
  const {
    lang,
    themeId,
    catalogProducts,
    catalogPagination,
    catalogAttributeFilters,
    attributeLabelCache,
    catalogIsLoading,
    catalogRefreshing,
    catalogError,
    retryCatalog,
    categories,
    brands,
    useCaseTags,
    offers,
    settings,
    effectiveNowMs,
    filters,
    updateFilters,
    resetFilters,
    setCatalogPage,
    handleNavigate,
    handleSelectProduct,
    setRequestModalProduct,
  } = useStore();

  return (
    <CatalogPage
      mode={category ? 'category' : 'shop'}
      lang={lang}
      themeId={themeId}
      products={catalogProducts}
      categories={categories}
      brands={brands}
      useCaseTags={useCaseTags}
      offers={offers}
      usdToSypRate={settings.usdToSypRate}
      nowMs={effectiveNowMs}
      filters={filters}
      onUpdateFilters={updateFilters}
      onResetFilters={resetFilters}
      onNavigate={handleNavigate}
      onSelectProduct={handleSelectProduct}
      onRequestProduct={setRequestModalProduct}
      remoteCatalog
      catalogPagination={catalogPagination}
      catalogAttributeFilters={catalogAttributeFilters}
      attributeLabelCache={attributeLabelCache}
      catalogIsLoading={catalogIsLoading}
      catalogRefreshing={catalogRefreshing}
      catalogError={catalogError}
      onRetryCatalog={retryCatalog}
      onCatalogPageChange={setCatalogPage}
    />
  );
}

export default CatalogContent;

export const getServerSideProps = storefrontPage('catalog');
