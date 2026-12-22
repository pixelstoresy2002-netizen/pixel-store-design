import type { Product, PublicProductVariant } from '../types/store.ts';

export function isVariantFamily(product: Product): boolean {
  return product.variantSelection?.enabled === true || product.variants?.enabled === true;
}

export function validVariantItems(product: Product): PublicProductVariant[] {
  if (product.variantSelection?.enabled !== true || !Array.isArray(product.variantSelection.items)) return [];
  return product.variantSelection.items.filter((item) =>
    typeof item?.id === 'string' && item.id.length > 0 &&
    typeof item.value === 'string' &&
    Number.isSafeInteger(item.priceUsdCents) && item.priceUsdCents >= 0 &&
    ['IN_STOCK', 'ON_REQUEST', 'OUT_OF_STOCK'].includes(item.stockStatus) &&
    typeof item.requestable === 'boolean',
  );
}

export function isRequestableVariant(item: PublicProductVariant): boolean {
  return item.requestable && item.stockStatus !== 'OUT_OF_STOCK';
}

export function selectedVariant(product: Product, id: string | null | undefined): PublicProductVariant | null {
  return validVariantItems(product).find((item) => item.id === id) ?? null;
}

export function defaultVariantId(product: Product): string | null {
  const id = product.variantSelection?.defaultSelectionId;
  const item = selectedVariant(product, id);
  return item && isRequestableVariant(item) ? item.id : null;
}

export function productDetailPath(product: Product): string {
  return `/products/${encodeURIComponent(product.slug ?? product.id)}`;
}

export function preserveFamilyHint(detail: Product, catalog: Product | undefined): Product {
  return !isVariantFamily(detail) && catalog?.variants?.enabled === true
    ? { ...detail, variants: catalog.variants }
    : detail;
}

export function variantGallery(product: Product, selectedId: string | null, gallery: string[]): string[] {
  const image = selectedVariant(product, selectedId)?.imageUrl?.trim();
  return image ? [image, ...gallery.filter((candidate) => candidate !== image)].slice(0, 5) : gallery;
}

export type CustomerInterestPayload = {
  product: Product;
  variantId?: string | null;
  customerName: string;
  phoneNumber: string;
  note: string;
};

export function customerInterestBody(payload: CustomerInterestPayload) {
  const { product, variantId, customerName, phoneNumber, note } = payload;
  if (isVariantFamily(product)) {
    const variant = selectedVariant(product, variantId);
    if (!variant || !isRequestableVariant(variant)) return null;
    return { productId: product.id, variantId: variant.id, customerName, customerPhone: phoneNumber, note };
  }
  return { productId: product.id, customerName, customerPhone: phoneNumber, note };
}
