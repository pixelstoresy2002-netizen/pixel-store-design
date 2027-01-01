'use client';

import React, { useEffect, useState } from 'react';
import Router from 'next/router';
import { useStore } from '../../context/StoreContext';
import { RequestModal } from './RequestModal';
import { StoreFooter } from './StoreFooter';
import { StorefrontView, StoreHeader } from './StoreHeader';

interface StorefrontShellProps {
  currentView: StorefrontView;
  activeCategoryId?: string | 'ALL';
  selectedServiceIdOverride?: string | 'ALL';
  children: React.ReactNode;
}

export const StorefrontShell: React.FC<StorefrontShellProps> = ({
  currentView,
  activeCategoryId,
  selectedServiceIdOverride,
  children,
}) => {
  const {
    lang,
    themeId,
    settings,
    services,
    categories,
    filters,
    selectedServiceId,
    activeOffersCount,
    pendingRequestsCount,
    storefrontDataStatus,
    requestModalProduct,
    requestModalVariantId,
    offers,
    effectiveNowMs,
    handleToggleLanguage,
    handleNavigate,
    handleSearchSubmit,
    setRequestModalProduct,
    setRequestModalVariantId,
    refreshRequestProduct,
    handleSubmitCustomerRequest,
  } = useStore();

  const [destination, setDestination] = useState<string | null>(null);
  useEffect(() => {
    const start = (url: string, options: { shallow: boolean }) => {
      const catalogPath = (path: string) => /^\/(catalog(?:[?#]|$)|category\/)/.test(path);
      if (options.shallow || (catalogPath(Router.asPath) && catalogPath(url))) {
        setDestination(null);
      } else {
        setDestination(url);
      }
    };
    const finish = (url: string) => setDestination(current => current === url ? null : current);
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
  const pageSurfaceClass =
    themeId === 'contrast'
      ? 'bg-[#ECEAF2] bg-pixel-subtle text-[#111318]'
      : 'bg-[#F4F3F7] bg-pixel-subtle text-[#111318]';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={`min-h-screen flex flex-col ${pageSurfaceClass}`}
    >
      <StoreHeader
        lang={lang}
        themeId={themeId}
        settings={settings}
        categories={categories}
        currentView={currentView}
        activeCategoryId={activeCategoryId ?? filters.categoryId}
        selectedServiceId={services.find(service => service.id === (selectedServiceIdOverride ?? selectedServiceId))?.slug ?? selectedServiceId}
        searchQuery={filters.searchQuery}
        activeOffersCount={activeOffersCount}
        pendingRequestsCount={pendingRequestsCount}
        onToggleLanguage={handleToggleLanguage}
        onNavigate={handleNavigate}
        onSearchSubmit={handleSearchSubmit}
      />

      {storefrontDataStatus === 'unavailable' && (
        <div role="alert" className="bg-rose-50 px-4 py-2 text-center text-xs font-medium text-rose-700">
          {lang === 'ar'
            ? 'تعذر تحميل منتجات المتجر حالياً. يرجى المحاولة لاحقاً.'
            : 'The store catalog is temporarily unavailable. Please try again later.'}
        </div>
      )}
      <main className="flex-1" aria-busy={!!destination}>
        {destination ? (
          <section role="status" data-testid="route-pending" className="max-w-[1600px] mx-auto p-4 space-y-4">
            <p className="font-bold">{lang === 'ar' ? 'جارٍ تحميل الصفحة…' : 'Loading page…'}</p>
            <div aria-hidden="true" className="h-16 border bg-white border-slate-200" />
            <div aria-hidden="true" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {Array.from({ length: /^(?:\/catalog|\/category)/.test(destination) ? 8 : 2 }, (_, index) => (
                <div key={index} className="aspect-[4/3] border bg-white border-slate-200 motion-safe:animate-pulse" />
              ))}
            </div>
          </section>
        ) : children}
      </main>

      <StoreFooter
        lang={lang}
        settings={settings}
        categories={categories}
        onNavigate={handleNavigate}
      />

      <RequestModal
        product={requestModalProduct}
        variantId={requestModalVariantId}
        offers={offers}
        usdToSypRate={settings.usdToSypRate}
        nowMs={effectiveNowMs}
        lang={lang}
        onClose={() => setRequestModalProduct(null)}
        onSelectVariant={setRequestModalVariantId}
        onRefreshProduct={refreshRequestProduct}
        onSubmitRequest={handleSubmitCustomerRequest}
      />
    </div>
  );
};
