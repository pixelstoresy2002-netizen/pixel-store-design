import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = process.env.CUSTOMER_TEST_URL || 'http://localhost:3110';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Local production build and populated fixture required');
const paths = ['/', '/catalog', '/products/fixture-simple', '/products/fixture-family', '/offers', '/services', '/services/cooling-solutions', '/contact'];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const samples = [], transitions = [];
try {
  for (let run = 1; run <= 3; run++) {
    for (const path of paths) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        window.lab = { cls: 0, lcp: 0, blocking: 0 };
        for (const type of ['layout-shift', 'largest-contentful-paint', 'longtask']) {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              if (type === 'layout-shift' && !entry.hadRecentInput) window.lab.cls += entry.value;
              if (type === 'largest-contentful-paint') window.lab.lcp = entry.startTime;
              if (type === 'longtask') window.lab.blocking += Math.max(0, entry.duration - 50);
            }
          }).observe({ type, buffered: true });
        }
      });
      for (const cache of ['cold', 'warm']) {
        const response = await page.goto(base + path, { waitUntil: 'load' });
        assert.equal(response.status(), 200, path);
        assert.ok(!(await response.text()).includes('next-devtools'), 'Production build required');
        await page.getByTestId('store-footer').waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        samples.push({ run, path, cache, ...await page.evaluate(() => {
          const n = performance.getEntriesByType('navigation')[0];
          const res = performance.getEntriesByType('resource');
          const bytes = items => items.reduce((sum, item) => sum + item.transferSize, 0);
          const data = res.filter(e => /\/api\/|\/_next\/data\/|[?&]_rsc=/.test(e.name));
          return { ...window.lab, ttfb: n.responseStart - n.requestStart, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
            htmlBytes: n.encodedBodySize, transferBytes: n.transferSize + bytes(res), jsBytes: bytes(res.filter(e => new URL(e.name).pathname.endsWith('.js'))),
            dataBytes: bytes(data), dataCount: data.length, duplicates: data.length - new Set(data.map(e => e.name)).size, requests: res.length + 1 };
        }), errors: [...errors] });
      }
      if (path === '/') {
        const go = async (name, action, target) => {
          const start = performance.now();
          await action();
          await target.waitFor();
          transitions.push({ run, name, ms: performance.now() - start });
        };
        await go('home-catalog', () => page.getByTestId('nav-tab-all-products').click(), page.getByTestId('catalog-product-grid'));
        await go('catalog-product', () => page.getByTestId('catalog-product-grid').locator('article button').first().click(), page.getByTestId('pdp-main-image-container'));
        await go('product-category', () => page.getByTestId('nav-tab-laptops').click(), page.getByTestId('catalog-product-grid'));
      }
      await context.close();
    }
  }
  await writeFile(process.argv[2] || 'storefront-performance.json', JSON.stringify({ browser: browser.version(), samples, transitions }, null, 2));
} finally { await browser.close(); }
