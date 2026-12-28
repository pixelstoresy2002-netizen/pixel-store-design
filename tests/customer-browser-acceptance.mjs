import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const output = 'test-results/customer-browser';
await mkdir(output, { recursive: true });
const base = process.env.CUSTOMER_TEST_URL || 'http://127.0.0.1:3109';
const productPath = '/products/' + (process.env.CUSTOMER_TEST_PRODUCT || 'rog-strix-g16');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext();
await context.route('**/*', (route) => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
const page = await context.newPage();
const paths = process.env.ACCEPTANCE_PRODUCT_ONLY ? [productPath] : ['/', '/catalog', productPath, '/offers', '/services', '/services/cooling-solutions', '/contact'];
let passed = 0, failed = 0;
for (const width of process.env.ACCEPTANCE_PRODUCT_ONLY ? [320, 390] : [320, 390, 768, 1440]) {
  await page.setViewportSize({ width, height: 900 });
  for (const path of paths) {
    try {
      const response = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.getByTestId('lang-toggle-btn').waitFor({ timeout: 15000 });
      for (const lang of ['ar', 'en']) {
        if (lang === 'en') { await page.getByTestId('lang-toggle-btn').click({ timeout: 5000 }); await page.waitForFunction(() => document.documentElement.lang === 'en'); }
        const result = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, width: innerWidth, scroll: document.documentElement.scrollWidth, body: document.body.innerText.length }));
        const ok = response?.status() === 200 && result.lang === lang && result.dir === (lang === 'ar' ? 'rtl' : 'ltr') && result.scroll <= result.width && result.body > 100;
        console.log(JSON.stringify({ path, width, lang, status: response?.status(), ...result, ok }));
        if (ok) passed++; else failed++;
        if ([320, 768, 1440].includes(width) && ['/catalog', productPath, '/services'].includes(path)) await page.screenshot({ path: `${output}/${path.replaceAll('/', '-')}-${width}-${lang}.png`, fullPage: true });
      }
    } catch (error) { failed += 2; console.log(JSON.stringify({ path, width, error: String(error).slice(0, 300) })); }
  }
}
for (const path of ['/products/pixel-nonexistent-test', '/services/pixel-nonexistent-test']) {
  const response = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const ok = response?.status() === 404;
  console.log(JSON.stringify({ path, status: response?.status(), ok }));
  if (ok) passed++; else failed++;
}
console.log(JSON.stringify({ passed, failed, screenshots: output }));
if (failed) process.exitCode = 1;
await browser.close();
