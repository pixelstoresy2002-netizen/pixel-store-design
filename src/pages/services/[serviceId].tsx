import { storefrontPage } from '@/lib/storefront-page';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';

import { ServicesPage } from '@/components/storefront/ServicesPage';
import { useStore } from '@/context/StoreContext';

export default function ServiceDetailPage({ serviceId }: { serviceId: string }) {
  const router = useRouter();
  const {
    lang,
    services,
    settings,
    setSelectedServiceId,
    handleNavigate,
  } = useStore();

  useEffect(() => {
    setSelectedServiceId(serviceId);
  }, [serviceId, setSelectedServiceId]);

  const handleSelectService = (nextServiceId: string | 'ALL') => {
    setSelectedServiceId(nextServiceId);
    if (nextServiceId === 'ALL') router.push('/services');
    else {
      const service = services.find((item) => item.id === nextServiceId);
      if (service) router.push(`/services/${encodeURIComponent(service.slug)}`);
    }
  };

  return (
    <ServicesPage
      lang={lang}
      services={services}
      selectedServiceId={serviceId}
      settings={settings}
      onSelectService={handleSelectService}
      onNavigate={handleNavigate}
    />
  );
}

export const getServerSideProps = storefrontPage('service');
