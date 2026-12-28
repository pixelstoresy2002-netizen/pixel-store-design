import { createServer } from 'node:http';
import { spawn } from 'node:child_process';

const apiPort = Number(process.env.FIXTURE_API_PORT ?? 4100);
const appPort = Number(process.env.FIXTURE_APP_PORT ?? 3200);
const now = '2026-12-23T00:00:00.000Z';
const bilingual = (ar, en) => ({ ar, en });
const categoryId = '11111111-1111-4111-8111-111111111111';
const brandId = '22222222-2222-4222-8222-222222222222';
const memoryId = '33333333-3333-4333-8333-333333333333';
const memory16Id = '44444444-4444-4444-8444-444444444444';
const memory32Id = '55555555-5555-4555-8555-555555555555';

const family = {
  id: '66666666-6666-4666-8666-666666666666', slug: 'fixture-gaming-laptop', sku: 'FIX-GAME-16',
  name: bilingual('لابتوب ألعاب تجريبي', 'Fixture Gaming Laptop'),
  description: bilingual('منتج اختبار محلي لعقد واجهة المتجر.', 'Local contract fixture for storefront testing.'),
  categoryId, brandId, useCaseIds: ['gaming'], priceUsd: 1200, condition: 'NEW', availability: 'IN_STOCK',
  primaryImage: '', secondaryImage: '', galleryImages: [], isBestSeller: true, isNewArrival: true,
  isFeatured: true, isActive: true, laptopSpecs: { processor: 'Core i7', memory: '16 GB', storage: '1 TB', display: '16 inch' },
  specs: [{ label: bilingual('التبريد', 'Cooling'), value: bilingual('مزدوج المروحة', 'Dual fan') }],
  attributes: [{ id: '77777777-7777-4777-8777-777777777777', definitionId: memoryId, valueId: memory16Id, name: bilingual('الذاكرة', 'Memory'), value: bilingual('16 جيجابايت', '16 GB'), sortOrder: 0 }],
  variants: { enabled: true, axisName: 'Memory', representative: { priceUsdCents: 120000, stockStatus: 'IN_STOCK', hasAvailableVariant: true }, defaultSelectionId: '88888888-8888-4888-8888-888888888888' },
  createdAt: now, updatedAt: now,
};

const simple = {
  ...family, id: '99999999-9999-4999-8999-999999999999', slug: 'fixture-simple-keyboard', sku: 'FIX-KEY-01',
  name: bilingual('كيبورد تجريبي', 'Fixture Keyboard'), priceUsd: 55, availability: 'ON_REQUEST',
  attributes: [], variants: { enabled: false, axisName: null, representative: { priceUsdCents: null, stockStatus: 'ON_REQUEST', hasAvailableVariant: false }, defaultSelectionId: null },
};

const variants = [
  { id: '88888888-8888-4888-8888-888888888888', value: '16 GB', priceUsdCents: 120000, stockStatus: 'IN_STOCK', requestable: true, imageUrl: null, sortOrder: 0 },
  { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', value: '32 GB', priceUsdCents: 135000, stockStatus: 'ON_REQUEST', requestable: true, imageUrl: null, sortOrder: 1 },
  { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', value: '64 GB', priceUsdCents: 150000, stockStatus: 'OUT_OF_STOCK', requestable: false, imageUrl: null, sortOrder: 2 },
];

function json(response, status, data) {
  response.writeHead(status, {
    'content-type': 'application/json',
    // The Customer app and its localhost-only API fixture use different ports.
    // Mirror the public API's browser-readable response behaviour for acceptance.
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  });
  response.end(JSON.stringify(data));
}

const api = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${apiPort}`);
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type, accept',
    });
    response.end();
    return;
  }
  if (url.pathname === '/api/catalog') {
    let items = [family, simple];
    const search = url.searchParams.get('q')?.toLowerCase();
    if (search) items = items.filter((item) => `${item.name.ar} ${item.name.en} ${item.sku}`.toLowerCase().includes(search));
    if (url.searchParams.get('sort') === 'price-asc') items = [...items].sort((a, b) => a.priceUsd - b.priceUsd);
    if (url.searchParams.get('sort') === 'price-desc') items = [...items].sort((a, b) => b.priceUsd - a.priceUsd);
    json(response, 200, { requestId: '00000000-0000-4000-8000-000000000001', data: {
      items, pagination: { page: 1, limit: Number(url.searchParams.get('limit') ?? 20), total: items.length, totalPages: 1 },
      attributeFilters: [{ id: memoryId, name: bilingual('الذاكرة', 'Memory'), values: [{ id: memory16Id, value: bilingual('16 جيجابايت', '16 GB') }, { id: memory32Id, value: bilingual('32 جيجابايت', '32 GB') }] }],
    } });
    return;
  }
  if (url.pathname.startsWith('/api/products/')) {
    const slug = decodeURIComponent(url.pathname.slice('/api/products/'.length));
    const product = slug === family.slug ? { ...family, priceUsdCents: 120000, effectivePriceUsdCents: 120000, variantSelection: { ...family.variants, items: variants } } : slug === simple.slug ? { ...simple, priceUsdCents: 5500, effectivePriceUsdCents: 5500, variantSelection: { ...simple.variants, items: [] } } : null;
    if (!product) { json(response, 404, { requestId: '00000000-0000-4000-8000-000000000002', error: { code: 'PRODUCT_NOT_FOUND', message: 'Not found' } }); return; }
    json(response, 200, { requestId: '00000000-0000-4000-8000-000000000003', data: { item: product } });
    return;
  }
  if (url.pathname === '/api/content') {
    json(response, 200, { requestId: '00000000-0000-4000-8000-000000000004', data: {
      catalog: { categories: [{ id: categoryId, slug: 'laptops', name: bilingual('لابتوبات', 'Laptops'), description: bilingual('اختبار محلي', 'Local test'), imageUrl: null, sortOrder: 0, parent: null, children: [], useCaseTags: [], productCount: 2 }], brands: [{ id: brandId, slug: 'fixture-brand', name: 'Fixture Brand', description: bilingual('', ''), logoUrl: null, websiteUrl: null, sortOrder: 0 }], useCaseTags: [{ id: 'gaming', slug: 'gaming', name: bilingual('ألعاب', 'Gaming'), description: bilingual('', ''), sortOrder: 0, categorySlugs: ['laptops'] }] },
      homepage: { banners: [{ id: 'hero', kind: 'HERO', title: bilingual('اختبار واجهة Pixel Store', 'Pixel Store UI Test'), subtitle: bilingual('بيانات محلية مؤقتة', 'Temporary local data'), imageUrl: '', destinationUrl: '/catalog', destinationLabel: bilingual('تصفح المنتجات', 'Browse products') }], featuredProducts: [family] },
      offers: [], services: [], settings: { storeName: bilingual('بيكسل ستور', 'PIXEL STORE'), storeDescription: bilingual('اختبار محلي', 'Local test'), usdToSypRate: 12500, contact: { phone: null, whatsapp: null, email: null, address: bilingual('', ''), facebook: null, instagram: null } },
    } });
    return;
  }
  if (url.pathname === '/api/customer-interest' && request.method === 'POST') {
    let body = '';
    for await (const chunk of request) body += chunk;
    const payload = JSON.parse(body || '{}');
    json(response, 201, { requestId: '00000000-0000-4000-8000-000000000005', data: { status: 'success', priceUsdCents: payload.variantId === variants[1].id ? 135000 : 120000, ...(payload.variantId ? { variantId: payload.variantId } : {}) } });
    return;
  }
  json(response, 404, { requestId: '00000000-0000-4000-8000-000000000006', error: { code: 'NOT_FOUND', message: 'Not found' } });
});

api.listen(apiPort, '127.0.0.1', () => {
  if (process.env.FIXTURE_API_ONLY === '1') return;
  const env = { ...process.env, NEXT_PUBLIC_API_BASE_URL: `http://127.0.0.1:${apiPort}` };
  const next = spawn(process.execPath, ['./node_modules/next/dist/bin/next', 'start', '-p', String(appPort), '-H', '127.0.0.1'], { cwd: process.cwd(), env, stdio: 'inherit' });
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    next.kill('SIGTERM');
    api.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3_000).unref();
  };
  process.on('SIGINT', stop); process.on('SIGTERM', stop); next.on('exit', () => api.close());
});
