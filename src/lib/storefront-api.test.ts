import assert from 'node:assert/strict';
import test from 'node:test';

import { apiUrl, mapApiContent, mapApiProduct } from './storefront-api.ts';
import type { Product } from '../types/store.ts';

test('public API content maps to the storefront presentation contract without mock data', () => {
  const mapped = mapApiContent({
    catalog: {
      categories: [{
        id: 'category-id', slug: 'laptops', name: { ar: 'لابتوبات', en: 'Laptops' },
        description: { ar: 'وصف', en: 'Description' }, imageUrl: 'https://images.example/laptops.jpg',
        sortOrder: 1, parent: null, useCaseTags: [{ slug: 'gaming' }],
      }],
      brands: [{ slug: 'asus', name: 'ASUS' }],
      useCaseTags: [{
        slug: 'gaming', name: { ar: 'ألعاب', en: 'Gaming' }, description: { ar: '', en: 'High performance' },
        categorySlugs: ['laptops'], sortOrder: 1,
      }],
    },
    homepage: {
      banners: [{
        id: 'banner-id', kind: 'HERO', title: { ar: 'عنوان', en: 'Title' }, subtitle: { ar: 'وصف', en: 'Subtitle' },
        imageUrl: 'https://images.example/banner.jpg', destinationUrl: '/catalog', destinationLabel: { ar: 'تسوق', en: 'Shop' },
      }],
    },
    offers: [{
      id: 'offer-id', title: { ar: 'عرض', en: 'Offer' }, priceUsdCents: 125_50,
      startsAt: '2026-01-01T00:00:00.000Z', endsAt: '2026-12-31T00:00:00.000Z', product: { id: 'product-id' },
    }],
    services: [{
      id: 'service-id', slug: 'cooling-solutions', name: { ar: 'تبريد', en: 'Cooling' },
      shortDescription: { ar: 'قصير', en: 'Short' }, description: { ar: 'تفاصيل', en: 'Details' },
      highlights: [{ titleAr: 'فحص', titleEn: 'Inspection', descriptionAr: 'دقيق', descriptionEn: 'Detailed' }],
      workflowSteps: [{ titleAr: 'خطوة', titleEn: 'Step' }], isFeatured: true,
      images: [{ url: 'https://images.example/service.jpg' }],
    }],
    settings: {
      storeName: { ar: 'بكسل', en: 'Pixel' }, storeDescription: { ar: 'متجر', en: 'Store' }, usdToSypRate: 12_500,
      contact: { phone: '+963', whatsapp: '+963', email: null, address: { ar: 'دمشق', en: 'Damascus' }, facebook: null, instagram: null },
    },
  });

  assert.equal(mapped.categories[0]?.id, 'laptops');
  assert.equal(mapped.categories[0]?.visualKey, 'https://images.example/laptops.jpg');
  assert.equal(mapped.brands[0]?.id, 'asus');
  assert.equal(mapped.heroSlides[0]?.targetView, 'shop');
  assert.equal(mapped.offers[0]?.offerPriceUsd, 125.5);
  assert.equal(mapped.services[0]?.galleryImages?.[0], 'https://images.example/service.jpg');
  assert.equal(mapped.settings?.usdToSypRate, 12_500);
});

test('public API URLs use the configured standalone API base', () => {
  assert.equal(apiUrl('/api/catalog?page=1'), 'https://api.pixelstoreonline.com/api/catalog?page=1');
});

test('missing English content falls back to Arabic without inventing translations', () => {
  const product: Product = {
    id: 'p', sku: 'SKU', name: { ar: 'حاسوب', en: '   ' },
    description: { ar: 'وصف', en: '' }, categoryId: 'computers', brandId: 'brand',
    useCaseIds: [], priceUsd: 100, condition: 'NEW', availability: 'IN_STOCK',
    primaryImage: '', secondaryImage: '', isBestSeller: false, isNewArrival: false,
    isFeatured: false, specs: [], createdAt: '2026-01-01',
  };
  const mapped = mapApiProduct(product);
  assert.equal(mapped.name.en, 'حاسوب');
  assert.equal(mapped.description.en, 'وصف');

  const content = mapApiContent({ catalog: { categories: [{
    id: 'c', slug: 'computers', name: { ar: 'حواسيب', en: ' ' },
    description: { ar: 'وصف القسم', en: '' }, imageUrl: null, sortOrder: 0,
    parent: null, useCaseTags: [],
  }] } });
  assert.equal(content.categories[0]?.name.en, 'حواسيب');
  assert.equal(content.categories[0]?.description.en, 'وصف القسم');
});
