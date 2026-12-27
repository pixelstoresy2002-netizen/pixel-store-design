import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.route('**/*', (route) => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
const page = await context.newPage();
let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); console.log(`PASS ${name}`); pass++; } catch (e) { console.log(`FAIL ${name} ${String(e).slice(0, 250)}`); fail++; } }
await check('attributes remain in URL while pagination changes', async () => {
  await page.goto('http://localhost:3110/catalog');
  await page.getByTestId('lang-toggle-btn').click();
  const filters = page.getByTestId('catalog-sidebar-filters').first();
  await filters.getByLabel('Red', { exact: true }).check();
  await page.waitForURL((url) => url.searchParams.getAll('attribute').length === 1);
  await filters.getByLabel('Blue', { exact: true }).check();
  await page.waitForURL((url) => url.searchParams.getAll('attribute').length === 2);
  await page.getByRole('button', { name: 'Page 2', exact: true }).click();
  await page.waitForURL((url) => url.searchParams.get('page') === '2');
  assert.equal(new URL(page.url()).searchParams.getAll('attribute').length, 2);
  await page.reload();
  await page.waitForURL((url) => url.searchParams.get('page') === '2' && url.searchParams.getAll('attribute').length === 2);
});
await check('variant selection changes authoritative price', async () => {
  await page.goto('http://localhost:3110/products/fixture-family');
  await page.getByTestId('lang-toggle-btn').click();
  const first = page.getByRole('button', { name: '1 TB', exact: true });
  assert.equal(await first.getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: '2 TB', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: '2 TB', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.ok(await page.getByText('$1,500', { exact: true }).first().isVisible());
});
await check('active simple offer shows discounted and base price', async () => {
  await page.goto('http://localhost:3110/products/fixture-simple');
  await page.getByTestId('lang-toggle-btn').click();
  assert.ok(await page.getByText('$900', { exact: true }).first().isVisible());
  assert.ok(await page.getByText('$1,200', { exact: true }).first().isVisible());
});
console.log(JSON.stringify({ pass, fail }));
await browser.close();
if (fail) process.exitCode = 1;
