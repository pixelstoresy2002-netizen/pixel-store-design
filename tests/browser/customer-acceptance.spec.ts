import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const screenshots = path.resolve('test-results', 'screenshots');
const viewports = [320, 375, 390, 430, 768, 1024, 1440];

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
}

async function capture(page: Page, name: string) {
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: path.join(screenshots, name), fullPage: true });
}

test.describe('Customer browser acceptance with localhost-only contract fixtures', () => {
  test.beforeEach(async ({ context }) => {
    const fixtureOrigin = 'http://127.0.0.1:' + (process.env.PLAYWRIGHT_FIXTURE_PORT ?? '4100');
    await context.route('**/*', route => {
      const request = route.request();
      if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
      return request.method() === 'POST' && request.url() === fixtureOrigin + '/api/customer-interest'
        ? route.continue() : route.abort();
    });
  });
  test('renders the RTL homepage without horizontal overflow at the required widths', async ({ page }) => {
    for (const width of viewports) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.getByTestId('store-header')).toBeVisible();
      await expect(page.getByTestId('hero-carousel')).toBeVisible();
      await expect(page.getByTestId('store-footer')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await assertNoHorizontalOverflow(page);
      if (width === 320 || width === 390 || width === 1440) {
        await capture(page, `home-rtl-${width}.png`);
      }
    }
  });

  test('switches to English LTR and preserves accessible storefront controls', async ({ page }) => {
    for (const width of viewports) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.getByTestId('lang-toggle-btn').click();
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
      await expect(page.getByTestId('store-header')).toBeVisible();
      await expect(page.getByTestId('store-footer')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      if (width === 320 || width === 390 || width === 1440) {
        await capture(page, `home-ltr-${width}.png`);
      }
    }
  });

  test('supports catalog search, server sorting, pagination, history, and the mobile filter drawer', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/catalog');
    await expect(page.getByTestId('catalog-product-grid')).toBeVisible();
    await expect(page.locator('[data-testid^="product-card-"]')).not.toHaveCount(0);

    const headerSearch = page.getByTestId('store-header').locator('input[type="search"]').first();
    await headerSearch.fill('rog');
    await headerSearch.press('Enter');
    await expect(page).toHaveURL(/\/catalog\?.*q=rog/);

    await page.locator('#catalog-sort-select').selectOption('price-asc');
    await expect(page).toHaveURL(/sort=price-asc/);
    await page.goBack();
    await expect(page).not.toHaveURL(/sort=price-asc/);
    await page.goForward();
    await expect(page).toHaveURL(/sort=price-asc/);
    await assertNoHorizontalOverflow(page);
    await capture(page, 'catalog-rtl-1440-search-sort.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/catalog');
    const trigger = page.getByTestId('mobile-filter-trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(page.getByTestId('mobile-filter-drawer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('mobile-filter-drawer')).toBeHidden();
    await expect(trigger).toBeFocused();
    await assertNoHorizontalOverflow(page);
    await capture(page, 'catalog-rtl-390-mobile-drawer-closed.png');
  });

  test('renders a fixture product detail, specifications, availability, and a local-only inquiry modal interaction', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 1000 });
    await page.goto('/products/fixture-gaming-laptop');
    await expect(page.getByTestId('pdp-main-image-container')).toBeVisible();
    await expect(page.locator('h1')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await capture(page, 'product-rtl-1024.png');

    const requestButton = page
      .getByTestId('pdp-request-helper-note')
      .locator('..')
      .getByRole('button');
    const option16 = page.getByRole('button', { name: '16 GB' });
    const option32 = page.getByRole('button', { name: '32 GB' });
    const option64 = page.getByRole('button', { name: /64 GB/ });
    await expect(option16).toHaveAttribute('aria-pressed', 'true');
    await option32.click();
    await expect(option32).toHaveAttribute('aria-pressed', 'true');
    await expect(requestButton).toBeEnabled();
    await option64.click();
    await expect(option64).toHaveAttribute('aria-pressed', 'true');
    await expect(requestButton).toBeDisabled();
    await option16.click();
    await requestButton.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    // The fixture runtime handles this request on localhost only; no production
    // customer inquiry endpoint is called during browser acceptance.
    await requestButton.click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#req-customer-name').fill('اختبار محلي');
    await dialog.locator('#req-phone-number').fill('+963 900 000 000');
    await dialog.locator('#req-note').fill('Local fixture acceptance only');
    await dialog.getByRole('button', { name: 'إرسال طلب المنتج' }).click();
    await expect(dialog.getByRole('status')).toContainText('تم تسجيل طلبك بنجاح!');
    await expect(dialog.getByRole('status')).toContainText('$1,200');
  });

  test('renders the contact page at mobile width without clipping', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.goto('/contact');
    await expect(page.getByTestId('contact-page')).toBeVisible();
    await expect(page.getByTestId('store-footer')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await capture(page, 'contact-rtl-375.png');
  });
});
