import assert from 'node:assert/strict';
import test from 'node:test';

import { changedProductPayload, createPayload, usdToCents, type LiveProductDraft } from './live-admin-products-contract.ts';

const draft: LiveProductDraft = {
  sku: 'PXL-1', slug: 'pixel-one', nameAr: 'منتج', nameEn: 'Product', descriptionAr: 'وصف', descriptionEn: 'Description',
  condition: 'NEW', stockStatus: 'IN_STOCK', isActive: true, categoryId: 'category-id', brandId: 'brand-id',
};

test('live product payload helpers retain integer cents and only send changed PATCH fields', () => {
  assert.equal(usdToCents('123.45'), 12345);
  assert.equal(usdToCents('123.456'), null);
  assert.deepEqual(createPayload({ ...draft, priceUsd: '10.50' }), {
    sku: 'PXL-1', slug: 'pixel-one', nameAr: 'منتج', nameEn: 'Product', priceUsdCents: 1050, categoryId: 'category-id', brandId: 'brand-id',
  });
  assert.deepEqual(changedProductPayload('product-id', '2026-12-01T00:00:00.000Z', draft, { ...draft, nameEn: 'Updated' }), {
    id: 'product-id', expectedUpdatedAt: '2026-12-01T00:00:00.000Z', nameEn: 'Updated',
  });
  assert.equal(changedProductPayload('product-id', '2026-12-01T00:00:00.000Z', draft, draft), null);
});
