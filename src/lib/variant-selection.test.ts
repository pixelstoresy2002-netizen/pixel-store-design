import assert from 'node:assert/strict';
import test from 'node:test';
import type { Product, PublicProductVariant } from '../types/store.ts';
import {
  customerInterestBody, defaultVariantId, isRequestableVariant, isVariantFamily,
  preserveFamilyHint, productDetailPath, selectedVariant, validVariantItems, variantGallery,
} from './variant-selection.ts';
import { mapApiProduct, submitCustomerInterest } from './storefront-api.ts';
import { resolveProductPricing } from '../utils/storeLogic.ts';

const productId = '11111111-1111-4111-8111-111111111111';
const firstId = '22222222-2222-4222-8222-222222222222';
const defaultId = '33333333-3333-4333-8333-333333333333';
const image = 'https://images.example/variant.jpg';
const item = (id: string, priceUsdCents: number, stockStatus: PublicProductVariant['stockStatus'], sortOrder: number, imageUrl: string | null = null): PublicProductVariant => ({
  id, value: `${priceUsdCents} GB`, priceUsdCents, stockStatus,
  requestable: stockStatus !== 'OUT_OF_STOCK', imageUrl, sortOrder,
});
const simple: Product = {
  id: productId, slug: 'demo-product', sku: 'PXL-1', name: { ar: 'منتج', en: 'Product' },
  description: { ar: 'وصف', en: 'Description' }, categoryId: 'laptops', brandId: 'pixel',
  useCaseIds: [], priceUsd: 10, condition: 'NEW', availability: 'IN_STOCK',
  primaryImage: '/assets/aistudio/image_c2b79728.png', secondaryImage: '/assets/aistudio/image_92b9c716.png',
  isBestSeller: false, isNewArrival: false, isFeatured: false, specs: [], createdAt: '2026-12-01T00:00:00.000Z',
};
const family: Product = {
  ...simple,
  variants: { enabled: true, axisName: 'Capacity', representative: { priceUsdCents: 800, stockStatus: 'IN_STOCK', hasAvailableVariant: true }, defaultSelectionId: defaultId },
  variantSelection: {
    enabled: true, axisName: 'Capacity', representative: { priceUsdCents: 800, stockStatus: 'IN_STOCK', hasAvailableVariant: true },
    defaultSelectionId: defaultId,
    items: [item(firstId, 800, 'ON_REQUEST', 0), item(defaultId, 1200, 'IN_STOCK', 1, image)],
  },
};

test('backend default is selected by stable ID even when another variant is cheaper and first', () => {
  assert.equal(defaultVariantId(family), defaultId);
  assert.equal(selectedVariant(family, defaultVariantId(family))?.priceUsdCents, 1200);
  assert.equal(selectedVariant(family, firstId)?.priceUsdCents, 800);
  assert.deepEqual(validVariantItems(family).map((variant) => variant.id), [firstId, defaultId]);
});

test('ON_REQUEST is requestable, OUT_OF_STOCK is selectable for display but blocked from inquiry', () => {
  assert.equal(isRequestableVariant(item(firstId, 800, 'ON_REQUEST', 0)), true);
  const unavailable = { ...family, variantSelection: { ...family.variantSelection!, items: [item(firstId, 800, 'OUT_OF_STOCK', 0)], defaultSelectionId: firstId } };
  assert.equal(defaultVariantId(unavailable), null);
  assert.equal(isRequestableVariant(selectedVariant(unavailable, firstId)!), false);
  assert.equal(customerInterestBody({ product: unavailable, variantId: firstId, customerName: 'Demo', phoneNumber: '+963900000000', note: '' }), null);
});

test('missing or stale default never auto-selects an unavailable or unrelated value', () => {
  assert.equal(defaultVariantId({ ...family, variantSelection: { ...family.variantSelection!, defaultSelectionId: null } }), null);
  assert.equal(defaultVariantId({ ...family, variantSelection: { ...family.variantSelection!, defaultSelectionId: 'foreign' } }), null);
  const updated = { ...family, variantSelection: { ...family.variantSelection!, items: [item(firstId, 800, 'ON_REQUEST', 0)], defaultSelectionId: firstId } };
  assert.equal(selectedVariant(updated, defaultId), null);
  assert.equal(defaultVariantId(updated), firstId);
});

test('variant image leads the existing gallery and missing image falls back to product gallery', () => {
  const gallery = [simple.primaryImage, simple.secondaryImage];
  assert.deepEqual(variantGallery(family, defaultId, gallery), [image, ...gallery]);
  assert.deepEqual(variantGallery(family, firstId, gallery), gallery);
  assert.deepEqual(variantGallery(family, null, gallery), gallery);
});

test('product-level offers never change a variant family representative price', () => {
  const offer = { id: 'offer', productId, title: simple.name, badgeText: simple.name, offerPriceUsd: 1, startTime: '2026-01-01T00:00:00.000Z', endTime: '2027-01-01T00:00:00.000Z', isExclusive: false };
  assert.equal(resolveProductPricing(family, [offer], 12000, Date.parse('2026-12-20T00:00:00.000Z')).effectiveUsd, family.priceUsd);
  assert.equal(resolveProductPricing(simple, [offer], 12000, Date.parse('2026-12-20T00:00:00.000Z')).effectiveUsd, 1);
});

test('variant inquiry sends only the selected stable ID and customer fields; simple inquiry omits stale ID', () => {
  const fields = { customerName: 'Demo', phoneNumber: '+963900000000', note: 'Question' };
  assert.deepEqual(customerInterestBody({ product: family, variantId: defaultId, ...fields }), {
    productId, variantId: defaultId, customerName: 'Demo', customerPhone: '+963900000000', note: 'Question',
  });
  assert.deepEqual(customerInterestBody({ product: simple, variantId: defaultId, ...fields }), {
    productId, customerName: 'Demo', customerPhone: '+963900000000', note: 'Question',
  });
});

test('catalog family points to detail; older detail without selectable data keeps family hint and blocks inquiry', () => {
  const summary = { ...family, variantSelection: undefined };
  const detail = preserveFamilyHint(simple, summary);
  assert.equal(isVariantFamily(detail), true);
  assert.equal(productDetailPath(summary), '/products/demo-product');
  assert.equal(defaultVariantId(detail), null);
  assert.equal(customerInterestBody({ product: detail, customerName: 'Demo', phoneNumber: '+963900000000', note: '' }), null);
  assert.equal(isVariantFamily(preserveFamilyHint(simple, undefined)), false);
});

test('valid 201 uses server confirmation, while an old 201 remains successful without invented price', async () => {
  const originalFetch = globalThis.fetch;
  const requests: unknown[] = [];
  try {
    globalThis.fetch = async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)));
      return Response.json({ requestId: 'test', data: requests.length === 1 ? { status: 'success', priceUsdCents: 1200, variantId: defaultId } : { status: 'success' } }, { status: 201 });
    };
    assert.deepEqual(await submitCustomerInterest({ product: family, variantId: defaultId, customerName: 'Demo', phoneNumber: '+963900000000', note: '' }), { status: 'success', priceUsdCents: 1200, variantId: defaultId });
    assert.deepEqual(await submitCustomerInterest({ product: simple, customerName: 'Demo', phoneNumber: '+963900000000', note: '' }), { status: 'success' });
    assert.equal((requests[1] as Record<string, unknown>).variantId, undefined);
  } finally { globalThis.fetch = originalFetch; }
});

test('a variant inquiry requires matching server variant and authoritative price', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const data of [
      { status: 'success' },
      { status: 'success', variantId: firstId, priceUsdCents: 1200 },
      { status: 'success', variantId: defaultId, priceUsdCents: -1 },
    ]) {
      globalThis.fetch = async () => Response.json({ data }, { status: 201 });
      assert.equal((await submitCustomerInterest({ product: family, variantId: defaultId, customerName: 'Demo', phoneNumber: '+963900000000', note: '' })).status, 'error');
    }
  } finally { globalThis.fetch = originalFetch; }
});

test('variant error codes and non-201 responses never become successful', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const [code, httpStatus, status] of [
      ['VARIANT_SELECTION_REQUIRED', 400, 'variant-required'],
      ['INVALID_VARIANT_SELECTION', 400, 'variant-invalid'],
      ['VARIANT_UNAVAILABLE', 409, 'variant-unavailable'],
      ['VALIDATION_ERROR', 400, 'validation-error'],
      ['DUPLICATE_REQUEST', 409, 'duplicate'],
      ['PRODUCT_UNAVAILABLE', 404, 'unavailable'],
      ['REQUEST_UNAVAILABLE', 503, 'error'],
      ['RATE_LIMITED', 429, 'rate-limited'],
      ['REQUEST_TOO_LARGE', 413, 'request-too-large'],
      ['INVALID_JSON', 400, 'error'],
    ] as const) {
      globalThis.fetch = async () => Response.json({ requestId: 'test', error: { code, message: 'Test' } }, { status: httpStatus });
      const result = await submitCustomerInterest({ product: family, variantId: defaultId, customerName: 'Demo', phoneNumber: '+963900000000', note: '' });
      assert.equal(result.status, status, code);
    }
    globalThis.fetch = async () => Response.json({ data: { status: 'success' } }, { status: 200 });
    assert.equal((await submitCustomerInterest({ product: simple, customerName: 'Demo', phoneNumber: '+963900000000', note: '' })).status, 'error');
    globalThis.fetch = async () => new Response('Service unavailable', { status: 503, headers: { 'content-type': 'text/plain' } });
    assert.equal((await submitCustomerInterest({ product: simple, customerName: 'Demo', phoneNumber: '+963900000000', note: '' })).status, 'error');
  } finally { globalThis.fetch = originalFetch; }
});

test('old simple response remains compatible with Arabic product labels', () => {
  const arabic = mapApiProduct({ ...simple, name: { ar: 'منتج', en: '' }, description: { ar: 'وصف', en: '' }, variants: undefined, variantSelection: undefined });
  assert.equal(isVariantFamily(arabic), false);
  assert.equal(arabic.name.en, arabic.name.ar);
  assert.equal(arabic.description.en, arabic.description.ar);
  assert.equal(defaultVariantId(arabic), null);
});
