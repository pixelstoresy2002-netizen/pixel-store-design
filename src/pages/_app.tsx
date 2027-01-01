import type { AppProps } from 'next/app';
import { useState } from 'react';
import type { Language } from '@/types/store';
import { CustomerLanguage } from '@/context/CustomerLanguage';
import Head from 'next/head';
import { StoreProvider } from '@/context/StoreContext';
import { StorefrontShell } from '@/components/storefront/StorefrontShell';
import type { StorefrontView } from '@/components/storefront/StoreHeader';
import type { StorefrontInitialData } from '@/lib/storefront-api';
import type { Product } from '@/types/store';
import '@/styles/globals.css';

interface SharedPageProps {
  initialData?: StorefrontInitialData;
  view: StorefrontView;
  pathname: string;
  product?: Product;
  serviceId?: string;
}

const storeTitle = 'Pixel Store — Electronics & Gaming Hardware';
const description = 'Interactive bilingual (Arabic RTL / English LTR) e-commerce storefront and admin design prototype for Pixel Store electronics, laptops, custom PC builds, and gaming hardware.';

export default function CustomerApp({ Component, pageProps }: AppProps<SharedPageProps>) {
  const { initialData, view, pathname, product, serviceId } = pageProps;
  const [lang, setLang] = useState<Language>('ar');
  if (!initialData) return <CustomerLanguage.Provider value={{ lang, setLang }}><Component {...pageProps} /></CustomerLanguage.Provider>;
  const service = initialData.services.find(item => item.id === serviceId);
  const name = product?.name.ar || service?.title.ar;
  const categorySlug = pathname.startsWith('/category/') ? pathname.split('/').pop() : undefined;
  const category = initialData.categories.find(item => item.slug === categorySlug);
  const pageName = name || category?.name[lang] || (view === 'shop' ? (lang === 'ar' ? 'جميع المنتجات' : 'All Products') : '');
  const title = pageName ? pageName + ' | Pixel Store' : storeTitle;
  const summary = product?.description.ar || service?.summary?.ar || description;
  return (
    <CustomerLanguage.Provider value={{ lang, setLang }}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={summary} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={summary} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={summary} />
        <link rel="canonical" href={'https://www.pixelstoreonline.com' + pathname} />
      </Head>
      <StoreProvider initialData={initialData}>
        <StorefrontShell currentView={view} activeCategoryId={product?.categoryId}
          selectedServiceIdOverride={serviceId}>
          <Component {...pageProps} />
        </StorefrontShell>
      </StoreProvider>
    </CustomerLanguage.Provider>
  );
}
