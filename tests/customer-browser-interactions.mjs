import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const base = process.env.CUSTOMER_TEST_URL || 'http://127.0.0.1:3109';
const productPath = '/products/' + (process.env.CUSTOMER_TEST_PRODUCT || 'rog-strix-g16');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.route('**/*', (route) => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
const page = await context.newPage();
let passed = 0, failed = 0;
async function check(name, run) { try { await run(); console.log(`PASS ${name}`); passed++; } catch (error) { console.log(`FAIL ${name}: ${String(error).slice(0, 240)}`); failed++; } }
await check('service card opens slug detail', async () => {
  await page.goto(base + '/services');
  await page.locator('a[href="/services/cooling-solutions"]').first().click();
  await page.waitForURL('**/services/cooling-solutions');
  assert.ok(await page.getByTestId('service-detail-gallery').isVisible());
});
await check('mobile filter drawer Escape restores focus', async () => {
  await page.goto(base + '/catalog');
  const trigger = page.getByTestId('mobile-filter-trigger');
  await trigger.click();
  assert.ok(await page.getByTestId('mobile-filter-drawer').isVisible());
  await page.keyboard.press('Escape');
  await page.getByTestId('mobile-filter-drawer').waitFor({ state: 'hidden' });
  assert.equal(await trigger.evaluate((element) => document.activeElement === element), true);
});
await check('catalog search updates URL and can clear', async () => {
  const search = page.getByRole('searchbox', { name: 'تصفية بالاسم' });
  await search.fill('ROG');
  await page.waitForURL(/q=ROG/);
  await search.fill('');
  await page.waitForURL((url) => !url.searchParams.has('q'));
});
await check('product gallery and inquiry dialog close with Escape', async () => {
  await page.goto(base + productPath);
  const zoom = page.getByTestId('pdp-zoom-toggle-btn');
  await zoom.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.getByTestId('pdp-main-image-container').getAttribute('data-zoom-active'), 'true');
  const trigger = page.getByRole('button', { name: /اطلب الآن/ }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ state: 'visible' });
  assert.equal(await dialog.evaluate((element) => element.contains(document.activeElement)), true);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
});
console.log(JSON.stringify({ passed, failed }));
await browser.close();
if (failed) process.exitCode = 1;
