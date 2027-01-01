import { beforeOfferChange } from './public-freshness';
import type { GetServerSideProps, GetServerSidePropsContext } from 'next';
import type { StorefrontView } from '@/components/storefront/StoreHeader';
import { catalogLocation, catalogSearchParams } from './catalog-contract';
import { getPublicProduct, getPublicService, getStorefrontInitialData, PublicApiError } from './storefront-api';
import { normalizeServiceRouteIdentifier } from './service-route';

type Route = 'home' | 'catalog' | 'product' | 'offers' | 'services' | 'service' | 'contact';

export function storefrontPage(route: Route): GetServerSideProps {
  return async ({ params, resolvedUrl, res }: GetServerSidePropsContext) => {
    const { pathname, filters, page } = catalogLocation(resolvedUrl);
    const view: StorefrontView = route === 'catalog' ? (params?.categoryId ? 'category' : 'shop')
      : route === 'service' ? 'services' : route;
    const sections = ['catalog', 'offers', 'settings'];
    if (route === 'home') sections.push('homepage');
    if (view === 'services') sections.push('services');

    const productSlug = params?.productId;
    const serviceSlug = normalizeServiceRouteIdentifier(typeof params?.serviceId === 'string' ? params.serviceId : undefined);
    if (route === 'service' && serviceSlug === 'service-cooling') {
      return { redirect: { destination: '/services/cooling-solutions', permanent: true } };
    }
    if (route === 'service' && !serviceSlug) return { notFound: true };
    res.setHeader('Cache-Control', 'private, no-store');
    const requestedAt = Date.now();
    let until = Infinity;
    const observeLifetime = (end: number) => { until = Math.min(until, end); };
    try {
      const [initialData, product, service] = await Promise.all([
        getStorefrontInitialData({
          sections, observeLifetime, products: ['home', 'product', 'offers'].includes(route),
          catalogQuery: route === 'catalog' ? catalogSearchParams(filters, page).toString() : undefined,
        }),
        typeof productSlug === 'string' ? getPublicProduct(productSlug, observeLifetime) : null,
        serviceSlug ? getPublicService(serviceSlug, observeLifetime) : null,
      ]);
      if (route === 'service' && !service) return { notFound: true };
      if (service) initialData.services = [service, ...initialData.services.filter(item => item.id !== service.id)];
      if (initialData.status === 'ready' && Number.isFinite(until)) {
        const seconds = Math.floor((beforeOfferChange(until, initialData.offers, requestedAt) - Date.now()) / 1000);
        if (seconds > 0) res.setHeader('Cache-Control', 'private, max-age=' + seconds + ', must-revalidate');
      }
      return { props: {
        initialData, view, pathname,
        ...(product ? { product } : {}),
        ...(service ? { serviceId: service.id } : {}),
      } };
    } catch (error) {
      if (error instanceof PublicApiError && error.status === 404) return { notFound: true };
      throw error;
    }
  };
}
