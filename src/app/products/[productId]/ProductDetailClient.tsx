'use client';
import { ProductDetailPage } from '@/components/storefront/ProductDetailPage';
import { StorefrontShell } from '@/components/storefront/StorefrontShell';
import { useStore } from '@/context/StoreContext';
import { isVariantFamily, preserveFamilyHint } from '@/lib/variant-selection';
import type { Product } from '@/types/store';
export default function ProductDetailClient({ product }: { product: Product }) {
  const { lang, themeId, products, catalogProducts, categories, brands, useCaseTags, offers, settings, effectiveNowMs, handleNavigate, handleSelectProduct, openRequestForProduct } = useStore();
  const catalogFamily = [...catalogProducts, ...products].find((item) => item.id === product.id && isVariantFamily(item));
  const detailProduct = preserveFamilyHint(product, catalogFamily);
  return <StorefrontShell currentView="product" activeCategoryId={product.categoryId}><ProductDetailPage key={`${detailProduct.id}:${detailProduct.updatedAt ?? ''}`} product={detailProduct} allProducts={products} categories={categories} brands={brands} useCaseTags={useCaseTags} offers={offers} usdToSypRate={settings.usdToSypRate} nowMs={effectiveNowMs} lang={lang} themeId={themeId} onNavigate={handleNavigate} onSelectProduct={handleSelectProduct} onRequestProduct={openRequestForProduct} /></StorefrontShell>;
}
