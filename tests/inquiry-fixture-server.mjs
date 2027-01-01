// Disposable local API for browser acceptance; never forwards writes.
import http from 'node:http';
const productId = '11111111-1111-4111-8111-111111111111';
const variantId = '22222222-2222-4222-8222-222222222222';
const simple = { id: productId, slug: 'fixture-simple', sku: 'FIXTURE', name: { ar: 'منتج تجريبي', en: 'Fixture Product' }, description: { ar: 'تجربة', en: 'Fixture' }, categoryId: 'laptops', brandId: 'pixel', useCaseIds: [], priceUsd: 1200, condition: 'NEW', availability: 'IN_STOCK', primaryImage: '', secondaryImage: '', galleryImages: [], isBestSeller: false, isNewArrival: false, isFeatured: true, isActive: true, specs: [], attributes: [], variants: { enabled: false, axisName: null, representative: { priceUsdCents: null, stockStatus: 'OUT_OF_STOCK', hasAvailableVariant: false }, defaultSelectionId: null }, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const summary = { enabled: true, axisName: 'Capacity', representative: { priceUsdCents: 120000, stockStatus: 'IN_STOCK', hasAvailableVariant: true }, defaultSelectionId: variantId };
const family = { ...simple, id: '33333333-3333-4333-8333-333333333333', slug: 'fixture-family', variants: summary, variantSelection: { ...summary, items: [{ id: variantId, value: '1 TB', priceUsdCents: 120000, stockStatus: 'IN_STOCK', requestable: true, imageUrl: '', sortOrder: 0 }] }, priceUsdCents: 120000, effectivePriceUsdCents: 120000 };
const content = { catalog: { categories: [], brands: [], useCaseTags: [] }, homepage: { banners: [] }, offers: [], services: [], settings: { storeName: { ar: 'اختبار', en: 'Test' }, storeDescription: { ar: '', en: '' }, usdToSypRate: 12000, contact: { phone: null, whatsapp: null, email: null, address: { ar: '', en: '' }, facebook: null, instagram: null } } };
if (process.env.FIXTURE_NO_SETTINGS === '1') content.settings = null;
const populated = process.env.POPULATED_FIXTURE === '1';
const definition = '44444444-4444-4444-8444-444444444444', red = '55555555-5555-4555-8555-555555555555', blue = '66666666-6666-4666-8666-666666666666';
if (populated) {
  const label = { ar: 'التبريد', en: 'Cooling' };
  content.services.push({ id: 'cooling', slug: 'cooling-solutions', name: label, shortDescription: label, description: label, highlights: [], workflowSteps: [], isFeatured: true, images: [1, 2].map(i => ({ url: `/assets/services/cooling-${i}.svg` })) });
  content.catalog.categories = ['laptops', 'new-laptops'].map((slug, index) => ({ slug, name: { ar: slug, en: slug }, sortOrder: index, parent: index ? { slug: 'laptops' } : null, useCaseTags: [] }));
  content.homepage.banners.push({ id: 'fixture-hero', kind: 'HERO', title: label, subtitle: label, imageUrl: '/assets/services/cooling-1.svg', destinationUrl: '/catalog', destinationLabel: label });
  family.variantSelection.items.push({ id: '77777777-7777-4777-8777-777777777777', value: '2 TB', priceUsdCents: 150000, stockStatus: 'ON_REQUEST', requestable: true, imageUrl: '', sortOrder: 1 });
  content.offers.push({ id: '88888888-8888-4888-8888-888888888888', title: { ar: 'عرض تجريبي', en: 'Fixture offer' }, priceUsdCents: 90000, startsAt: '2020-01-01T00:00:00.000Z', endsAt: process.env.FIXTURE_OFFER_END || '2035-01-01T00:00:00.000Z', product: { id: productId } });
}
if (process.env.UX_FIXTURE === '1') {
  const section = content.catalog;
  section.brands.push({ slug: 'pixel', name: 'Fixture Brand' });
  for (let i = 1; i <= 14; i++) {
    section.categories.push({ ...section.categories[1], slug: 'child-' + i, name: { ar: 'أجهزة وملحقات ' + i, en: 'Devices and accessories ' + i } });
  }
  section.useCaseTags.push({ slug: 'gaming', name: { ar: 'ألعاب', en: 'Gaming' }, description: {}, categorySlugs: ['laptops'], sortOrder: 0 });
  for (const n of [2, 3]) content.homepage.banners.push({ ...content.homepage.banners[0], id: 'hero-' + n, title: { ar: 'شريحة ' + n, en: 'Slide ' + n } });
}
const inventory = [simple, family, ...Array.from({ length: 23 }, (_, i) => ({ ...simple, id: `99999999-9999-4999-8999-${String(i + 1).padStart(12, '0')}`, slug: `fixture-${i + 1}`, sku: `FIXTURE-${i + 1}`, name: { ar: `منتج تجريبي ${i + 1}`, en: `Fixture ${i + 1}` } }))];
function catalog(params) {
  if (!populated) return { items: [simple, family], pagination: { page: 1, limit: 20, total: 2, totalPages: 1 }, attributeFilters: [] };
  const selections = params.getAll('attribute').map((x) => x.split(':')[1]);
  let items = inventory.filter((_, i) => !selections.length || selections.includes(i % 2 ? blue : red));
  const page = Number(params.get('page')) || 1, limit = Number(params.get('limit')) || 20, total = items.length;
  items = items.slice((page - 1) * limit, page * limit);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }, attributeFilters: [{ id: definition, name: { ar: 'اللون', en: 'Color' }, values: [{ id: red, value: { ar: 'أحمر', en: 'Red' } }, { id: blue, value: { ar: 'أزرق', en: 'Blue' } }] }] };
}
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:3998');
  res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', 'content-type,accept'); res.setHeader('access-control-allow-methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
  if (req.method !== 'GET') { res.writeHead(405).end(); return; }
  if (process.env.UX_FIXTURE === '1') res.setHeader('cache-control', 'public, max-age=15');
  const data = url.pathname === '/api/content' ? content : url.pathname === '/api/catalog' ? catalog(url.searchParams) : url.pathname === '/api/products/fixture-family' ? { item: family } : url.pathname === '/api/products/fixture-simple' ? { item: simple } : populated && url.pathname === '/api/services/cooling-solutions' ? { item: content.services[0] } : null;
  res.writeHead(data ? 200 : 404, { 'content-type': 'application/json' }); res.end(JSON.stringify(data ? { requestId: 'fixture', data } : { requestId: 'fixture', error: { code: 'NOT_FOUND', message: 'Fixture not found' } }));
}).listen(3998, '127.0.0.1', () => console.log('fixture listening 3998'));
