import { notFound } from 'next/navigation';
import { getPublicProduct, PublicApiError } from '@/lib/storefront-api';
import ProductDetailClient from './ProductDetailClient';
export const dynamic = 'force-dynamic';
export default async function ProductDetailRoutePage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  let product;
  try {
    product = await getPublicProduct(decodeURIComponent(productId));
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) notFound();
    throw error;
  }
  return <ProductDetailClient product={product} />;
}
