import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CATALOG_PAGE_SIZE,
  catalogSearchParams,
  filtersFromCatalogSearchParams,
  pageFromCatalogSearchParams,
  catalogHistoryUrl,
  readCatalogPagination,
  lastCatalogPage,
  priceInputUsd,
} from './catalog-contract.ts';

const definition = '550e8400-e29b-41d4-a716-446655440011';
const first = '550e8400-e29b-41d4-a716-446655440012';
const second = '550e8400-e29b-41d4-a716-446655440013';

const defaults = {
  searchQuery: '',
  categoryId: 'ALL' as const,
  subcategoryId: 'ALL' as const,
  useCaseId: 'ALL' as const,
  brandIds: [],
  attributeSelections: [],
  minPriceUsd: 0,
  maxPriceUsd: null,
  conditions: [],
  availabilities: [],
  onlyOffers: false,
  onlyBestSellers: false,
  onlyNewArrivals: false,
  sortBy: 'featured' as const,
};

test('catalog JSON contract serializes readable filter values and pagination', () => {
  const params = catalogSearchParams({
    ...defaults,
    searchQuery: 'ROG G16',
    categoryId: 'laptops',
    brandIds: ['lenovo', 'asus', 'lenovo'],
    conditions: ['NEW'],
    sortBy: 'price-asc',
  }, 2, CATALOG_PAGE_SIZE);

  assert.equal(params.get('q'), 'ROG G16');
  assert.deepEqual(params.getAll('brand'), ['asus', 'lenovo']);
  assert.deepEqual(params.getAll('condition'), ['NEW']);
  assert.equal(params.get('sort'), 'price-asc');
  assert.equal(params.get('page'), '2');
});

test('catalog URL state round-trips supported filters and rejects unsupported values', () => {
  const params = new URLSearchParams(
    'page=3&q=ThinkPad&category=laptops&brand=lenovo&condition=USED&condition=INVALID&availability=IN_STOCK&sort=newest',
  );
  const filters = filtersFromCatalogSearchParams(params, defaults);

  assert.equal(pageFromCatalogSearchParams(params), 3);
  assert.equal(filters.searchQuery, 'ThinkPad');
  assert.equal(filters.categoryId, 'laptops');
  assert.deepEqual(filters.brandIds, ['lenovo']);
  assert.deepEqual(filters.conditions, ['USED']);
  assert.deepEqual(filters.availabilities, ['IN_STOCK']);
  assert.equal(filters.sortBy, 'newest');
});

test('unselected maximum is unbounded, while an explicit maximum round-trips', () => {
  assert.equal(catalogSearchParams(defaults).has('maxPriceUsd'), false);
  assert.equal(filtersFromCatalogSearchParams(new URLSearchParams(), defaults).maxPriceUsd, null);
  const params = catalogSearchParams({ ...defaults, minPriceUsd: 500, maxPriceUsd: 5000 });
  assert.equal(params.get('minPriceUsd'), '500');
  assert.equal(params.get('maxPriceUsd'), '5000');
  assert.equal(filtersFromCatalogSearchParams(params, defaults).maxPriceUsd, 5000);
});

test('blank and malformed saved prices follow backend parsing rules', () => {
  for (const value of ['', '1.234', '-1', 'Infinity', '999999999999999999']) {
    const filters = filtersFromCatalogSearchParams(new URLSearchParams(`minPriceUsd=${value}&maxPriceUsd=${value}`), defaults);
    assert.equal(filters.minPriceUsd, 0, value);
    assert.equal(filters.maxPriceUsd, null, value);
  }
  assert.equal(filtersFromCatalogSearchParams(new URLSearchParams('maxPriceUsd=0'), defaults).maxPriceUsd, 0);
  assert.equal(filtersFromCatalogSearchParams(new URLSearchParams('minPriceUsd=1.25'), defaults).minPriceUsd, 1.25);
  assert.equal(priceInputUsd('1.234'), 1.23);
  assert.equal(priceInputUsd('-3'), 0);
  assert.equal(priceInputUsd(''), null);
});

test('malformed pagination cannot replace a valid catalog state', () => {
  assert.deepEqual(readCatalogPagination({ page: 2, limit: 20, total: 75, totalPages: 4 }), { page: 2, limit: 20, total: 75, totalPages: 4 });
  assert.equal(readCatalogPagination({ page: '2', limit: 20, total: 75, totalPages: 4 }), null);
  assert.equal(readCatalogPagination({ page: 1, limit: 20, total: -1, totalPages: 0 }), null);
  assert.equal(readCatalogPagination(undefined), null);
  assert.equal(lastCatalogPage({ page: 8, limit: 20, total: 0, totalPages: 0 }), 1);
  assert.equal(lastCatalogPage({ page: 8, limit: 20, total: 41, totalPages: 3 }), 3);
});

test('combined search and filters use only supported backend query keys', () => {
  const params = catalogSearchParams({
    ...defaults, searchQuery: ' gaming ', categoryId: 'laptops', subcategoryId: 'gaming-laptops',
    useCaseId: 'gaming', brandIds: ['asus'], conditions: ['NEW'], availabilities: ['ON_REQUEST'],
    minPriceUsd: 1200, maxPriceUsd: null, onlyBestSellers: true, onlyNewArrivals: true,
    onlyOffers: true, sortBy: 'price-desc',
  }, 3);
  assert.equal(params.get('q'), 'gaming');
  assert.equal(params.get('category'), 'laptops');
  assert.equal(params.get('subcategory'), 'gaming-laptops');
  assert.equal(params.get('useCase'), 'gaming');
  assert.deepEqual(params.getAll('brand'), ['asus']);
  assert.deepEqual(params.getAll('condition'), ['NEW']);
  assert.deepEqual(params.getAll('availability'), ['ON_REQUEST']);
  assert.equal(params.get('minPriceUsd'), '1200');
  assert.equal(params.has('maxPriceUsd'), false);
  assert.equal(params.get('bestSeller'), '1');
  assert.equal(params.get('newArrival'), '1');
  assert.equal(params.get('onlyOffers'), '1');
  assert.equal(params.get('sort'), 'price-desc');
  assert.equal(params.get('page'), '3');
  assert.equal(params.get('limit'), '20');
});

test('attribute URLs round-trip through search, sorting, pages and browser history snapshots', () => {
  const selected = [{ definitionId: definition, valueId: first }, { definitionId: definition, valueId: second }];
  const filters = { ...defaults, categoryId: 'laptops', brandIds: ['asus'], searchQuery: 'ROG', sortBy: 'price-desc' as const, attributeSelections: selected };
  const pageTwo = catalogHistoryUrl(filters, 2);
  const back = catalogHistoryUrl({ ...filters, attributeSelections: [selected[0]] }, 1);
  assert.deepEqual(new URL(pageTwo, 'https://example.test').searchParams.getAll('attribute'), [
    `${definition}:${first}`, `${definition}:${second}`,
  ]);
  const restored = filtersFromCatalogSearchParams(new URL(pageTwo, 'https://example.test').searchParams, defaults);
  assert.deepEqual(restored.attributeSelections, selected);
  assert.equal(restored.searchQuery, 'ROG');
  assert.deepEqual(restored.brandIds, ['asus']);
  assert.equal(restored.categoryId, 'laptops');
  assert.equal(restored.sortBy, 'price-desc');
  assert.equal(pageFromCatalogSearchParams(new URL(pageTwo, 'https://example.test').searchParams), 2);
  assert.deepEqual(filtersFromCatalogSearchParams(new URL(back, 'https://example.test').searchParams, defaults).attributeSelections, [selected[0]]);
  assert.equal(pageFromCatalogSearchParams(new URL(back, 'https://example.test').searchParams), 1);
  assert.equal(catalogHistoryUrl({ ...filters, attributeSelections: [] }).includes('attribute='), false);
  assert.equal(new URL(catalogHistoryUrl(filters, 1, '/category/laptops'), 'https://example.test').pathname, '/category/laptops');
});

test('shared attribute URL omits unsupported parameters from API requests but preserves them in history', () => {
  const filters = { ...defaults, attributeSelections: [{ definitionId: definition, valueId: first }] };
  assert.equal(catalogSearchParams(filters, 1, 20, false).has('attribute'), false);
  assert.equal(catalogSearchParams(filters, 1, 20, true).get('attribute'), `${definition}:${first}`);
  assert.equal(catalogHistoryUrl(filters).includes('attribute='), true);
});
