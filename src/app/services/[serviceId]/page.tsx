import { notFound } from 'next/navigation';

import { getPublicService, PublicApiError } from '../../../lib/storefront-api';
import { normalizeServiceRouteIdentifier } from '../../../lib/service-route';
import { ServiceDetailClient } from './ServiceDetailClient';

export default async function ServiceDetailRoutePage({
  params,
}: {
  params: Promise<{ serviceId: string }>;
}) {
  const { serviceId: routeParam } = await params;
  const identifier = normalizeServiceRouteIdentifier(routeParam);
  if (!identifier) notFound();

  let service;
  try {
    service = await getPublicService(identifier);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  if (!service) notFound();

  return <ServiceDetailClient serviceId={service.id} />;
}
