import { storefrontPage } from '@/lib/storefront-page';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { ServicesPage } from '@/components/storefront/ServicesPage';
import { useStore } from '@/context/StoreContext';

function ServicesContent() {
  const router = useRouter();
  const serviceParam = typeof router.query.service === 'string' ? router.query.service : 'ALL';

  const {
    lang,
    services,
    settings,
    setSelectedServiceId,
    handleNavigate,
  } = useStore();

  useEffect(() => {
    setSelectedServiceId(serviceParam);
  }, [serviceParam, setSelectedServiceId]);

  const effectiveServiceId =
    serviceParam !== 'ALL' ? serviceParam : 'ALL';

  const handleSelectService = (srvId: string | 'ALL') => {
    setSelectedServiceId(srvId);
    if (srvId === 'ALL') {
      router.push('/services');
    } else {
      const service = services.find((item) => item.id === srvId);
      if (service) router.push(`/services/${encodeURIComponent(service.slug)}`);
    }
  };

  return (
    <ServicesPage
      lang={lang}
      services={services}
      selectedServiceId={effectiveServiceId}
      settings={settings}
      onSelectService={handleSelectService}
      onNavigate={handleNavigate}
    />
  );
}

export default ServicesContent;

export const getServerSideProps = storefrontPage('services');
