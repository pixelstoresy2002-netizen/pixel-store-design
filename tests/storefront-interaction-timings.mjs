import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

const base = new URL(process.env.CUSTOMER_TEST_URL || 'http://127.0.0.1:3110');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const samples = [], network = [];
try {
  for (let run = 1; run <= 3; run++) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    let step = 'initial';
    const bodies = [];
    page.on('response', r => {
      if (!['fetch', 'xhr'].includes(r.request().resourceType())) return;
      const navigation = step;
      bodies.push((async () => {
        const url = new URL(r.url()), bytes = await r.body();
        network.push({ run, navigation, path: url.pathname, query: [...url.searchParams.keys()], mime: r.headers()['content-type'],
          bytes: bytes.length, status: r.status(), method: r.request().method(), resource: r.request().resourceType() });
      })().catch(() => {}));
    });
    const id = name => page.getByTestId(name);
    async function time(name, action, ready) {
      step = name;
      const start = performance.now();
      await action(); await ready();
      samples.push({ run, name, ms: performance.now() - start });
    }
    await page.goto(base.href, { waitUntil: 'load' });
    await time('language', () => id('lang-toggle-btn').click(), () => expect(page.locator('html')).toHaveAttribute('dir', 'ltr'));
    await time('home-catalog', () => id('nav-tab-all-products').click(), () => id('catalog-product-grid').waitFor());
    const cards = id('catalog-product-grid').locator('article');
    async function apiTiming(name, action, predicate) {
      const response = page.waitForResponse(r => r.ok() && r.url().startsWith('http://127.0.0.1:3998/api/catalog?') && predicate(new URL(r.url()).searchParams));
      await time(name, action, async () => {
        const { data } = await (await response).json();
        await expect(cards).toHaveCount(data.items.length);
      });
    }
    const search = id('store-header').locator('input[type=search]').first();
    await search.fill('fixture');
    await apiTiming('search', () => search.press('Enter'), q => q.get('q') === 'fixture');
    await apiTiming('sort', () => page.locator('#catalog-sort-select').selectOption('price-asc'), q => q.get('sort') === 'price-asc');
    const filters = id('catalog-sidebar-filters').first();
    const red = filters.getByLabel('Red', { exact: true });
    await apiTiming('attribute', () => red.check(), q => q.has('attribute'));
    await apiTiming('clear attribute', () => red.uncheck(), q => !q.has('attribute'));
    await apiTiming('page 2', () => page.getByRole('button', { name: 'Page 2', exact: true }).click(), q => q.get('page') === '2');
    await apiTiming('back', () => page.goBack(), q => q.get('page') === '1');
    await apiTiming('forward', () => page.goForward(), q => q.get('page') === '2');
    await time('category', () => id('nav-tab-laptops').click(), () => expect(cards).toHaveCount(20));
    await time('catalog-product', () => cards.first().locator('button').first().click(), () => id('pdp-main-image-container').waitFor());
    await time('related-product', () => id('product-card-33333333-3333-4333-8333-333333333333').locator('button').first().click(), () => page.getByRole('button', { name: '2 TB' }).waitFor());
    await time('select variant', () => page.getByRole('button', { name: '2 TB' }).click(), () => expect(page.getByText('$1,500', { exact: true }).first()).toBeVisible());
    await Promise.all(bodies);
    await page.close();
  }
} finally {
  await writeFile(process.argv[2], JSON.stringify({ samples, network }, null, 2));
  await browser.close();
}
