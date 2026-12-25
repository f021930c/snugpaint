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

    // Wait for starter books to sync and appear
    await expect(page.getByTestId('book-card-animals-friends')).toBeVisible();
    await expect(page.getByTestId('book-card-toys-vehicles')).toBeVisible();
    await expect(page.getByTestId('book-card-magic-castles')).toBeVisible();
    await expect(page.getByTestId('book-card-nature-villages')).toBeVisible();

    // Ensure zero horizontal overflow on home screen
    const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowHome).toBe(false);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `home-${vp.name}.png`) });

    // Open Animals & Friends -> first page
    await page.getByTestId('book-card-animals-friends').click();
    const firstPage = page.locator('[data-testid^="page-card-"]').first();
    await expect(firstPage).toBeVisible();
    await firstPage.click();

    const canvas = page.getByTestId('color-canvas');
    await expect(canvas).toBeVisible();

    // Wait for canvas to finish loading
    await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(100);
    expect(box!.height).toBeGreaterThan(100);

    // 1. Tap-to-fill with Paint Bucket
    await page.getByTestId('tool-bucket').click();
    await page.getByTestId('swatch-#EF4444').click();
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.4);

    // 2. Draw with Rainbow Brush using simulated active stylus (pen) pointer events
    await page.getByTestId('tool-rainbow').click();
    await page.evaluate(
      ({ x0, y0, x1, y1 }) => {
        const stage = document.querySelector('main');
        if (!stage) return;
        stage.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            pointerId: 42,
            pointerType: 'pen',
            pressure: 0.8,
            clientX: x0,
            clientY: y0,
          }),
        );
        stage.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 42,
            pointerType: 'pen',
            pressure: 0.9,
            clientX: x1,
            clientY: y1,
          }),
        );
        stage.dispatchEvent(
          new PointerEvent('pointerup', {
            bubbles: true,
            pointerId: 42,
            pointerType: 'pen',
            pressure: 0,
            clientX: x1,
            clientY: y1,
          }),
        );
      },
      {
        x0: box!.x + box!.width * 0.3,
        y0: box!.y + box!.height * 0.6,
        x1: box!.x + box!.width * 0.7,
        y1: box!.y + box!.height * 0.65,
      },
    );

    // 3. Toggle Peek Reference Card and verify image decoded
    const peekBtn = page.getByTestId('peek-btn');
    await expect(peekBtn).toBeVisible();
    await peekBtn.click();
    const peekCard = page.getByTestId('peek-card');
    await expect(peekCard).toBeVisible();
    await expect.poll(async () => {
      return peekCard.locator('img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
    }).toBe(true);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `workspace-${vp.name}.png`) });

    // 4. Undo & Clear (and verify Clear is undoable!)
    await expect(page.getByTestId('undo-btn')).toBeEnabled();
    await page.getByTestId('clear-btn').click();
    await page.getByTestId('confirm-clear-btn').click();
    await expect(page.getByTestId('undo-btn')).toBeEnabled();
    await page.getByTestId('undo-btn').click();

    expect(errors).toEqual([]);
  });
}

test('legal modal (Privacy, Terms, Data Collection) & offline-first reload', async ({ page, context }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/', { waitUntil: 'networkidle' });

  // Wait for sync to cache all starter books in IndexedDB
  await expect(page.getByTestId('book-card-animals-friends')).toBeVisible();

  // Check Legal Modal & all 3 tabs
  await page.getByTestId('open-legal-btn').click();
  await expect(page.getByTestId('legal-modal')).toBeVisible();
  await expect(page.getByText("Zero Personal Data Collected:")).toBeVisible();

  await page.getByRole('button', { name: 'Terms & Liability' }).click();
  await expect(page.getByText('Limitation of Liability:')).toBeVisible();

  await page.getByRole('button', { name: 'Data Collection' }).click();
  await expect(page.getByText('On-device IndexedDB only')).toBeVisible();
  await page.getByRole('button', { name: 'Close legal info' }).click();

  // Wait briefly for Service Worker & IndexedDB assets to settle, then go OFFLINE
  await page.waitForTimeout(1500);
  await context.setOffline(true);

  // Reload while offline — app & cached books should still load cleanly!
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('book-card-animals-friends')).toBeVisible({ timeout: 10_000 });
  await page.getByTestId('book-card-animals-friends').click();
  await page.locator('[data-testid^="page-card-"]').first().click();
  await expect(page.getByTestId('color-canvas')).toBeVisible();
  await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

  await context.setOffline(false);
});
