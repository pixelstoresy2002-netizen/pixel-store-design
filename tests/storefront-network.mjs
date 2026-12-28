// Run against the production build configured for the populated localhost API.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

const base = process.env.CUSTOMER_TEST_URL || 'http://localhost:3110';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const api = 'http://127.0.0.1:3998';
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
const records = [], violations = [], observations = [];
const requestSteps = new WeakMap();
let step = 'initial', payload;
context.on('request', request => {
  requestSteps.set(request, step);
  const url = new URL(request.url());
  const headers = Object.keys(request.headers());
  if (url.searchParams.has('_rsc') || headers.some(k => /^(rsc|next-router-state-tree|next-router-prefetch|next-router-segment-prefetch|next-url)$/i.test(k))) {
    violations.push([step, 'Flight request', url.pathname]);
  }
});
context.on('response', response => {
  const navigation = requestSteps.get(response.request()) || step;
  observations.push((async () => {
    const request = response.request(), url = new URL(response.url());
    const type = request.resourceType(), mime = response.headers()['content-type'] || '';
    const row = { navigation, method: request.method(), url: url.pathname + url.search, type, status: response.status(), mime };
    records.push(row);
    if (/text\/x-component/i.test(mime)) violations.push([navigation, 'Flight MIME', url.pathname]);
    if (['fetch', 'xhr'].includes(type) || url.pathname.startsWith('/_next/data/')) {
      if ([204, 304].includes(response.status())) return;
      assert.match(mime, /application\/(?:[^;]+\+)?json/i, url.pathname);
      if (await response.finished() && request.failure()) {
        row.cancelled = true;
        return;
      }
      const json = await response.json();
      if (url.pathname.startsWith('/api/')) assert.ok(json.requestId && (json.data || json.error));
      else if (url.pathname.startsWith('/_next/data/')) assert.ok(json.pageProps || json.notFound);
      assert.doesNotMatch(JSON.stringify(json), /self\.__next_f\.push|\\n[0-9a-f]+:I\[/);
      row.json = true;
    }
  })().catch(error => violations.push([navigation, error.message])));
});
// Only local fixture writes are fulfilled. All navigation and page data travel over the network.
await context.route('**/*', route => {
  const r = route.request();
  if (['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return route.continue();
  if (r.method() === 'POST' && r.url() === api + '/api/customer-interest') {
    payload = r.postDataJSON();
    return route.fulfill({ status: 201, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ requestId: 'fixture', data: { status: 'success', priceUsdCents: 150000, variantId: payload.variantId } }) });
  }
  violations.push([step, 'unexpected write', new URL(r.url()).pathname]);
  return route.abort();
});
const page = await context.newPage();
page.on('pageerror', e => violations.push([step, e.message]));
const testId = id => page.getByTestId(id);
const pageCount = n => expect(testId('catalog-product-grid').locator('article')).toHaveCount(n);
try {
  const home = await page.goto(base, { waitUntil: 'load' });
  const html = await home.text();
  assert.match(html, /data-testid="store-header"/);
  assert.match(html, /__NEXT_DATA__/);
  assert.doesNotMatch(html, /self\.__next_f/);
  await page.evaluate(() => { window.navigationSentinel = 'same-document'; });
  await testId('lang-toggle-btn').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  step = 'catalog';
  await testId('nav-tab-all-products').click();
  await pageCount(20);
  step = 'search';
  const search = testId('store-header').locator('input[type=search]').first();
  await search.fill('fixture'); await search.press('Enter');
  await expect(page).toHaveURL(/q=fixture/);
  await expect.poll(() => records.some(r => r.json && r.url.startsWith('/api/catalog?') && r.url.includes('q=fixture'))).toBe(true);
  step = 'sort';
  await page.locator('#catalog-sort-select').selectOption('price-asc');
  await expect(page).toHaveURL(/sort=price-asc/);
  assert.equal(new URL(page.url()).searchParams.get('q'), 'fixture');
  await expect.poll(() => records.some(r => r.json && r.url.startsWith('/api/catalog?') && r.url.includes('sort=price-asc'))).toBe(true);
  step = 'attribute';
  const filters = testId('catalog-sidebar-filters').first();
  await filters.getByLabel('Red', { exact: true }).check();
  await pageCount(13);
  await filters.getByLabel('Blue', { exact: true }).check();
  await pageCount(20);
  step = 'pagination';
  await page.getByRole('button', { name: 'Page 2', exact: true }).click();
  await pageCount(5);
  assert.equal(new URL(page.url()).searchParams.getAll('attribute').length, 2);
  await page.goBack(); await pageCount(20); await page.goForward(); await pageCount(5);
  assert.equal(await page.evaluate(() => window.navigationSentinel), 'same-document');
  step = 'deep link and refresh';
  const reload = await page.reload(); await pageCount(5);
  assert.equal((await reload.text()).match(/<article\b/g)?.length, 5);
  await page.evaluate(() => { window.navigationSentinel = 'same-document'; });
  await testId('lang-toggle-btn').click();
  step = 'category';
  await testId('nav-tab-laptops').click(); await expect(page).toHaveURL(/\/category\/laptops/); await pageCount(20);
  const child = page.getByRole('button', { name: 'new-laptops', exact: true }).first();
  await child.click();
  await expect(page).toHaveURL(/\/category\/laptops\/new-laptops/); await pageCount(20);
  step = 'product';
  await testId('catalog-product-grid').locator('article button').first().click();
  await expect(page).toHaveURL(/products\/fixture-simple/);
  await expect(testId('countdown-badge-prominent')).toBeVisible();
  step = 'related variant and inquiry';
  await testId('product-card-33333333-3333-4333-8333-333333333333').locator('button').first().click();
  await expect(page).toHaveURL(/products\/fixture-family/);
  await page.getByRole('button', { name: '2 TB', exact: true }).click();
  await expect(page.getByText('$1,500', { exact: true }).first()).toBeVisible();
  const trigger = testId('pdp-request-helper-note').locator('..').getByRole('button');
  await trigger.click(); const dialog = page.getByRole('dialog');
  await dialog.locator('#req-customer-name').fill('Fixture'); await dialog.locator('#req-phone-number').fill('+15550100001');
  await dialog.locator('button[type=submit]').click();
  await expect(dialog.getByText('Confirmed price: $1,500')).toBeVisible();
  assert.equal(payload.variantId, '77777777-7777-4777-8777-777777777777');
  await dialog.getByRole('button', { name: 'Return to Store' }).click(); await expect(trigger).toBeFocused();
  step = 'offers';
  await testId('nav-tab-exclusive-offers').click(); await expect(page).toHaveURL(/\/offers$/); await expect(testId('countdown-badge-compact').first()).toBeVisible();
  step = 'services';
  await testId('nav-tab-services').click(); await page.locator('a[href="/services/cooling-solutions"]').first().click();
  await expect(testId('service-detail-gallery')).toBeVisible(); await testId('service-gallery-next').click();
  step = 'contact';
  await testId('store-footer').getByRole('button', { name: /contact/i }).first().click(); await expect(testId('contact-page')).toBeVisible();
  assert.equal(await page.evaluate(() => window.navigationSentinel), 'same-document');
  step = 'catalog error, retry and empty result';
  await testId('nav-tab-all-products').click(); await pageCount(20);
  let attempts = 0;
  await context.route(url => url.origin === api && url.pathname === '/api/catalog' && url.searchParams.get('q') === 'fixture-empty', route => {
    attempts++;
    return route.fulfill({
      status: attempts === 1 ? 503 : 200, contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(attempts === 1 ? { requestId: 'fixture', error: { code: 'UNAVAILABLE', message: 'Fixture failure' } }
        : { requestId: 'fixture', data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }, attributeFilters: [] } }),
    });
  });
  await search.fill('fixture-empty'); await search.press('Enter');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reset All Filters', exact: true })).toBeVisible();
  assert.equal(attempts, 2);
  step = '404';
  for (const path of ['/missing-route', '/products/no-such-product', '/services/no-such-service']) assert.equal((await page.goto(base + path)).status(), 404);
  await expect(page.getByText('الخدمة المطلوبة غير موجودة', { exact: true })).toBeVisible();
  await Promise.all(observations);
  assert.ok(records.some(r => r.url.startsWith('/_next/data/') && r.json));
  assert.ok(records.some(r => r.url.startsWith('/api/catalog?') && r.json));
  assert.deepEqual(violations, []);
  console.log('PASS', records.length, 'responses;', records.filter(r => r.json).length, 'JSON; zero Flight');
} finally {
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify({ records, violations }, null, 2));
  await browser.close();
}
