// Paired DOM-event-to-visible-frame measurements; exclude Playwright's actionability polling.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const samples = [];
try {
  for (let pair = 0; pair < 7; pair++) {
    const ports = pair % 2 ? [3110, 3112] : [3112, 3110];
    for (const port of ports) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto('http://127.0.0.1:' + port);
      const metrics = await page.evaluate(async () => {
        const values = {};
        const id = name => document.querySelector('[data-testid="' + name + '"]');
        const grid = () => id('catalog-product-grid');
        const card = () => grid()?.querySelector('article button');
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        const measure = async (name, action, ready) => {
          const start = performance.now();
          action();
          while (!ready()) {
            if (performance.now() - start > 8000) throw new Error('Timeout: ' + name);
            await frame();
          }
          await frame();
          values[name] = performance.now() - start;
        };
        await measure('language', () => id('lang-toggle-btn').click(), () => document.documentElement.lang === 'en');
        await measure('home-catalog', () => id('nav-tab-all-products').click(), () => Boolean(card()));
        const fetched = predicate => performance.getEntriesByType('resource').some(entry => {
          const url = new URL(entry.name);
          return url.pathname === '/api/catalog' && entry.initiatorType === 'fetch' && predicate(url.searchParams);
        });
        const search = id('store-header').querySelector('input[type=search]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, 'fixture');
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await measure('search', () => search.form.requestSubmit(), () => fetched(params => params.get('q') === 'fixture') && Boolean(card()));
        const sort = document.querySelector('#catalog-sort-select');
        await measure('sort', () => {
          sort.value = 'price-asc';
          sort.dispatchEvent(new Event('change', { bubbles: true }));
        }, () => fetched(params => params.get('sort') === 'price-asc') && Boolean(card()));
        const box = id('catalog-sidebar-filters').querySelector('input[type=checkbox][aria-label="Red"]') ||
          [...id('catalog-sidebar-filters').querySelectorAll('label')].find(el => el.textContent.trim() === 'Red')?.querySelector('input');
        if (!box) throw new Error('Missing populated filter');
        await measure('attribute', () => box.click(), () => grid()?.querySelectorAll('article').length === 13);
        await measure('clear attribute', () => box.click(), () => grid()?.querySelectorAll('article').length === 20);
        const warmFilter = [];
        for (let i = 0; i < 5; i++) {
          const start = performance.now();
          await measure('warm attribute', () => box.click(), () => grid()?.querySelectorAll('article').length === 13);
          const reads = performance.getEntriesByType('resource').filter(entry =>
            entry.startTime >= start && new URL(entry.name).pathname === '/api/catalog');
          warmFilter.push({ ms: values['warm attribute'], reads: reads.length, fetchMs: reads[0]?.duration ?? null });
          await measure('warm clear', () => box.click(), () => grid()?.querySelectorAll('article').length === 20);
        }
        values.warmFilter = warmFilter;
        await measure('catalog-product', () => card().click(), () => Boolean(id('pdp-main-image-container')));
        await measure('related-product', () => id('product-card-33333333-3333-4333-8333-333333333333').querySelector('button').click(),
          () => location.pathname.endsWith('/fixture-family') && Boolean(document.querySelector('fieldset button')));
        const option = [...document.querySelectorAll('fieldset button')].find(el => el.textContent.trim() === '2 TB');
        await measure('select variant', () => option.click(), () => option.getAttribute('aria-pressed') === 'true' && document.body.innerText.includes('$1,500'));
        return values;
      });
      assert.equal(metrics.warmFilter.length, 5);
      samples.push({ pair, router: port === 3110 ? 'pages' : 'app', metrics });
      await page.close();
    }
  }
} finally {
  await writeFile(process.argv[2], JSON.stringify(samples, null, 2));
  await browser.close();
}
