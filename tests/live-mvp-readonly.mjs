import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.CUSTOMER_TEST_URL || 'http://localhost:3111';
const productPath = '/products/' + (process.env.CUSTOMER_TEST_PRODUCT || 'rog-strix-g16');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.route('**/*', (route) => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
const page = await context.newPage();
const errors = [], failures = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('requestfailed', (request) => failures.push({ url: request.url(), error: request.failure()?.errorText }));
let passed = 0, failed = 0;
async function check(name, fn) { try { await fn(); console.log(`PASS ${name}`); passed++; } catch (error) { console.log(`FAIL ${name}: ${String(error).slice(0, 400)}`); failed++; } }
await check('catalog loads visible product cards without horizontal overflow', async () => {
  const response = await page.goto(base + '/catalog', { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  await page.getByTestId('catalog-product-grid').waitFor();
  assert.ok(await page.getByTestId('catalog-product-grid').locator('article').count() > 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
await check('live product detail exposes expected price and gallery', async () => {
  const response = await page.goto(base + productPath, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  await page.getByTestId('pdp-main-image-container').waitFor();
  assert.ok(await page.getByText('$1,490', { exact: true }).first().isVisible());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
await check('service slug navigation and image rendering', async () => {
  await page.goto(base + '/services', { waitUntil: 'domcontentloaded' });
  await page.locator('a[href="/services/cooling-solutions"]').first().click();
  await page.waitForURL('**/services/cooling-solutions');
  const gallery = page.getByTestId('service-detail-gallery'); await gallery.waitFor();
  const image = gallery.locator('img').first();
  if (await image.count()) await image.evaluate((el) => { if (!el.complete || !el.naturalWidth) throw new Error('Service image did not load'); });
});
await check('published empty offers page loads', async () => {
  const response = await page.goto(base + '/offers', { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  assert.ok((await page.locator('body').innerText()).length > 50);
});
console.log(JSON.stringify({ passed, failed, errors, failures }));
await browser.close();
if (failed || errors.some((error) => /hydrat/i.test(error))) process.exitCode = 1;
