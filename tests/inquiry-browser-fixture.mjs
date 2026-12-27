import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
let code = 'success', calls = [], release;
await context.route('**/*', async (route) => {
  const request = route.request();
  if (request.method() !== 'POST') {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
    return route.abort();
  }
  if (request.url() !== 'http://127.0.0.1:3998/api/customer-interest') return route.abort();
  const body = request.postDataJSON(); calls.push(body);
  await new Promise((resolve) => { release = resolve; });
  const errors = { VALIDATION_ERROR: 400, VARIANT_UNAVAILABLE: 409, DUPLICATE_REQUEST: 409, REQUEST_UNAVAILABLE: 503, RATE_LIMITED: 429, REQUEST_TOO_LARGE: 413 };
  const status = code === 'success' ? 201 : errors[code];
  return route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(code === 'success' ? { requestId: 'fixture', data: { status: 'success', priceUsdCents: 120000, ...(body.variantId ? { variantId: body.variantId } : {}) } } : { requestId: 'fixture', error: { code, message: 'Simulated local response' } }) });
});
const page = await context.newPage();
let passed = 0, failed = 0;
async function check(name, fn) { try { await fn(); console.log(`PASS ${name}`); passed++; } catch (error) { console.log(`FAIL ${name}: ${String(error).slice(0, 300)}`); failed++; } }
async function open(slug) {
  await page.goto(`http://localhost:3110/products/${slug}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const toggle = document.querySelector('[data-testid="lang-toggle-btn"]');
    return toggle && Object.keys(toggle).some((key) => key.startsWith('__reactProps$'));
  });
  await page.getByTestId('lang-toggle-btn').click();
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  const trigger = page.getByRole('button', { name: 'Request Now', exact: true }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog'); await dialog.waitFor({ state: 'visible' });
  await dialog.locator('#req-customer-name').fill('Fixture Customer');
  await dialog.locator('#req-phone-number').fill('+15550100001');
  return { dialog, trigger };
}
async function submit(dialog) {
  const button = dialog.locator('button[type=submit]'); await button.click();
  await button.waitFor({ state: 'visible' });
  assert.equal(await button.isDisabled(), true);
  await dialog.locator('form').dispatchEvent('submit');
  assert.equal(calls.length, 1);
  release();
}
if (process.env.CHECK_NO_RATE === '1') {
  await check('missing rate is not displayed as zero', async () => {
    await page.goto('http://localhost:3110/products/fixture-simple', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('lang-toggle-btn').click();
    assert.ok(await page.getByText('Exchange rate unavailable').first().isVisible());
    assert.ok(await page.getByText('$1,200', { exact: true }).first().isVisible());
  });
}
for (const [slug, variant] of [['fixture-simple', false], ['fixture-family', true]]) {
  await check(`${slug} success, authoritative price and focus`, async () => {
    calls = []; code = 'success';
    const { dialog, trigger } = await open(slug); await submit(dialog);
    await dialog.getByText('Your Request Has Been Recorded!').waitFor();
    await dialog.getByText('Confirmed price: $1,200').waitFor();
    assert.deepEqual(calls[0], { productId: variant ? '33333333-3333-4333-8333-333333333333' : '11111111-1111-4111-8111-111111111111', ...(variant ? { variantId: '22222222-2222-4222-8222-222222222222' } : {}), customerName: 'Fixture Customer', customerPhone: '+15550100001', note: '' });
    await dialog.getByRole('button', { name: 'Return to Store' }).click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await trigger.evaluate((el) => el === document.activeElement), true);
  });
}
for (const [error, message] of [['VALIDATION_ERROR', 'Please check your name and phone number'], ['VARIANT_UNAVAILABLE', 'This option is no longer available'], ['DUPLICATE_REQUEST', 'A matching request was received recently'], ['REQUEST_UNAVAILABLE', 'Your request could not be recorded right now'], ['RATE_LIMITED', 'Too many requests'], ['REQUEST_TOO_LARGE', 'The request is too large']]) {
  await check(`${error} simulated response`, async () => {
    calls = []; code = error; const { dialog } = await open(error === 'VARIANT_UNAVAILABLE' ? 'fixture-family' : 'fixture-simple');
    await submit(dialog); await dialog.getByText(message, { exact: false }).waitFor();
    assert.equal(calls.length, 1);
  });
}
console.log(JSON.stringify({ passed, failed }));
await browser.close();
if (failed) process.exitCode = 1;
