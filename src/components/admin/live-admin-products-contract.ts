export type LiveProductDraft = {
  sku: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  condition: 'NEW' | 'USED';
  stockStatus: 'IN_STOCK' | 'OUT_OF_STOCK' | 'ON_REQUEST';
  isActive: boolean;
  categoryId: string;
  brandId: string;
};

export type LiveProductCreateDraft = Pick<LiveProductDraft, 'sku' | 'slug' | 'nameAr' | 'nameEn' | 'categoryId' | 'brandId'> & {
  priceUsd: string;
};

export function usdToCents(value: string): number | null {
  const match = /^(?:0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const [dollars] = value.trim().split('.');
  const cents = Number(dollars) * 100 + Number((match[1] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 100_000_000 ? cents : null;
}

export function createPayload(draft: LiveProductCreateDraft) {
  const priceUsdCents = usdToCents(draft.priceUsd);
  if (priceUsdCents === null) return null;
  return {
    sku: draft.sku.trim(), slug: draft.slug.trim(), nameAr: draft.nameAr.trim(), nameEn: draft.nameEn.trim(),
    priceUsdCents, categoryId: draft.categoryId, brandId: draft.brandId,
  };
}

export function changedProductPayload(
  id: string,
  expectedUpdatedAt: string,
  original: LiveProductDraft,
  draft: LiveProductDraft,
) {
  const payload: Record<string, string | boolean> = { id, expectedUpdatedAt };
  (Object.keys(draft) as Array<keyof LiveProductDraft>).forEach((key) => {
    const value = typeof draft[key] === 'string' ? draft[key].trim() : draft[key];
    const previous = typeof original[key] === 'string' ? original[key].trim() : original[key];
    if (value !== previous) payload[key] = value;
  });
  return Object.keys(payload).length > 2 ? payload : null;
}
