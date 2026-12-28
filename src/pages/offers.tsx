import { storefrontPage } from '@/lib/storefront-page';
import React from 'react';
import { OffersPage } from '@/components/storefront/OffersPage';
import { useStore } from '@/context/StoreContext';

export default function OffersRoutePage() {
  const {
    lang,
    products,
    brands,
    offers,
    settings,
    effectiveNowMs,
    handleNavigate,
    handleSelectProduct,
    setRequestModalProduct,
  } = useStore();

  return (
    <OffersPage
      lang={lang}
      products={products}
      brands={brands}
      offers={offers}
      usdToSypRate={settings.usdToSypRate}
      nowMs={effectiveNowMs}
      onNavigate={handleNavigate}
      onSelectProduct={handleSelectProduct}
      onRequestProduct={(prod) => setRequestModalProduct(prod)}
    />
  );
}

export const getServerSideProps = storefrontPage('offers');
