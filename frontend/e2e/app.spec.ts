import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve('test-screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: 'mobile-portrait', width: 390, height: 844 },
  { name: 'mobile-landscape', width: 844, height: 390 },
  { name: 'tablet-portrait', width: 768, height: 1024 },
  { name: 'tablet-landscape', width: 1024, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
];

for (const vp of VIEWPORTS) {
  test(`responsive layout & colouring flow on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/', { waitUntil: 'networkidle' });

    // Verify 50 categories loaded & NO admin button exists in frontend
    const bookCards = page.locator('[data-testid^="book-card-"]');
    await expect(bookCards.first()).toBeVisible();
    expect(await bookCards.count()).toBeGreaterThanOrEqual(50);
    await expect(page.getByTestId('open-admin-btn')).toHaveCount(0);

    // Ensure zero horizontal overflow on home screen
    const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowHome).toBe(false);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `home-${vp.name}.png`) });

    // Open first category and verify 50+ drawings
    await bookCards.first().click();
    const pageCards = page.locator('[data-testid^="page-card-"]');
    await expect(pageCards.first()).toBeVisible();
    expect(await pageCards.count()).toBeGreaterThanOrEqual(50);

    // Open first drawing
    await pageCards.first().click();
    const canvas = page.getByTestId('color-canvas');
    await expect(canvas).toBeVisible();
    await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(100);
    expect(box!.height).toBeGreaterThan(100);

    // Paint bucket fill
    await page.getByTestId('tool-bucket').click();
    await page.getByTestId('swatch-#EF4444').click();
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.45);

    // Simulated active stylus (pen) rainbow stroke
    await page.getByTestId('tool-rainbow').click();
    await page.evaluate(
      ({ x0, y0, x1, y1 }) => {
        const stage = document.querySelector('main');
        if (!stage) return;
        stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 42, pointerType: 'pen', pressure: 0.8, clientX: x0, clientY: y0 }));
        stage.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 42, pointerType: 'pen', pressure: 0.9, clientX: x1, clientY: y1 }));
        stage.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 42, pointerType: 'pen', pressure: 0, clientX: x1, clientY: y1 }));
      },
      {
        x0: box!.x + box!.width * 0.3,
        y0: box!.y + box!.height * 0.6,
        x1: box!.x + box!.width * 0.7,
        y1: box!.y + box!.height * 0.65,
      },
    );

    // Peek Reference Card
    const peekBtn = page.getByTestId('peek-btn');
    await expect(peekBtn).toBeVisible();
    await peekBtn.click();
    const peekCard = page.getByTestId('peek-card');
    await expect(peekCard).toBeVisible();
    await expect.poll(async () => peekCard.locator('img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `workspace-${vp.name}.png`) });

    // Undoable Clear
    await page.getByTestId('clear-btn').click();
    await page.getByTestId('confirm-clear-btn').click();
    await expect(page.getByTestId('undo-btn')).toBeEnabled();
    await page.getByTestId('undo-btn').click();

    expect(errors).toEqual([]);
  });
}

test('SEO metadata, legal modal & offline-first reload', async ({ page, context }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/', { waitUntil: 'networkidle' });

  await expect(page).toHaveTitle(/SnugPaint/);
  const ldJson = await page.locator('script[type="application/ld+json"]').textContent();
  expect(ldJson).toContain('MobileApplication');
  expect(ldJson).toContain('SnugPaint');

  const bookCards = page.locator('[data-testid^="book-card-"]');
  await expect(bookCards.first()).toBeVisible();

  // Legal modal
  await page.getByTestId('open-legal-btn').click();
  await expect(page.getByTestId('legal-modal')).toBeVisible();
  await expect(page.getByText('Zero Personal Data Collected:')).toBeVisible();
  await page.getByRole('button', { name: 'Close legal info' }).click();

  // Open first book & first page so it caches in IndexedDB, then go OFFLINE
  await bookCards.first().click();
  const firstPage = page.locator('[data-testid^="page-card-"]').first();
  await expect(firstPage).toBeVisible();
  await firstPage.click();
  await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });
  await page.waitForTimeout(1200);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-testid^="book-card-"]').first()).toBeVisible({ timeout: 10_000 });
  await context.setOffline(false);
});
