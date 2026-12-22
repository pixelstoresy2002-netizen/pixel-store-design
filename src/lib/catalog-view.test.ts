import assert from 'node:assert/strict';
import test from 'node:test';
import type { FilterState, Offer, Product } from '../types/store.ts';
import { catalogPageWindow, catalogResultCount, catalogTotalPages, catalogVisibleProducts, resetLocalPageAfterFilterChange } from './catalog-view.ts';
import { resolveProductPricing } from '../utils/storeLogic.ts';

const now = new Date('2026-10-27T12:00:00Z').getTime();
const filters: FilterState = {
  searchQuery: 'not on this page', categoryId: 'other', subcategoryId: 'ALL', useCaseId: 'ALL',
  brandIds: ['other'], attributeSelections: [], minPriceUsd: 0, maxPriceUsd: null, conditions: [], availabilities: [],
  onlyOffers: false, onlyBestSellers: false, onlyNewArrivals: false, sortBy: 'price-asc',
};
const base: Product = {
  id: 'family-1', sku: 'F1', name: { ar: 'عائلة', en: 'Family' },
  description: { ar: '', en: '' }, categoryId: 'laptops', brandId: 'asus', useCaseIds: [],
  priceUsd: 6000, condition: 'NEW', availability: 'ON_REQUEST', primaryImage: 'a', secondaryImage: 'b',
  isBestSeller: false, isNewArrival: false, isFeatured: false, specs: [], createdAt: '2026-10-01T00:00:00Z',
  variants: { enabled: true, axisName: 'Storage', representative: { priceUsdCents: 600000, stockStatus: 'ON_REQUEST', hasAvailableVariant: true }, defaultSelectionId: 'not-cheapest' },
};
const expensive = { ...base, id: 'family-2', priceUsd: 9000 };
const offer: Offer = {
  id: 'offer', productId: base.id, title: { ar: '', en: '' }, badgeText: { ar: '', en: '' },
  offerPriceUsd: 100, startTime: '2026-10-01T00:00:00Z', endTime: '2026-11-01T00:00:00Z', isExclusive: false,
};

test('server page keeps one returned family per card in backend order regardless of local filters and sort', () => {
  const page = [expensive, base];
  assert.strictEqual(catalogVisibleProducts(page, true, [offer], 1, filters, now), page);
  assert.deepEqual(catalogVisibleProducts(page, false, [offer], 1, filters, now), []);
  assert.equal(catalogResultCount(true, 101, page.length), 101);
  assert.equal(catalogResultCount(true, 0, 0), 0);
  assert.equal(catalogTotalPages(true, 6, page.length, 20), 6);
  assert.equal(catalogTotalPages(true, 0, 0, 20), 0);
});

test('representative family values and simple offers remain separate', () => {
  assert.equal(base.priceUsd, 6000);
  assert.equal(base.availability, 'ON_REQUEST');
  assert.equal(resolveProductPricing(base, [offer], 1, now).effectiveUsd, 6000);
  const simple = { ...base, variants: undefined };
  assert.equal(resolveProductPricing(simple, [offer], 1, now).effectiveUsd, 100);
  assert.deepEqual(catalogVisibleProducts([base], true, [], 1, { ...filters, maxPriceUsd: null }, now), [base]);
});

test('filter changes reset only local pagination; the remote provider owns its page and URL', () => {
  const pages: number[] = [];
  resetLocalPageAfterFilterChange(true, (page) => pages.push(page));
  assert.equal(pages.length, 0);
  resetLocalPageAfterFilterChange(false, (page) => pages.push(page));
  assert.deepEqual(pages, [1]);
});

test('large catalog pagination keeps the current page reachable with bounded controls', () => {
  assert.deepEqual(catalogPageWindow(1, 3), [1, 2, 3]);
  assert.deepEqual(catalogPageWindow(500, 1000), [1, 499, 500, 501, 1000]);
  assert.deepEqual(catalogPageWindow(1000, 1000), [1, 998, 999, 1000]);
  assert.deepEqual(catalogPageWindow(9, 0), []);
});
