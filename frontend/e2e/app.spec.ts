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
  test(`responsive layout, SEO URLs & coloured thumbnail on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/', { waitUntil: 'networkidle' });

    const bookCards = page.locator('[data-testid^="book-card-"]');
    await expect(bookCards.first()).toBeVisible();
    expect(await bookCards.count()).toBe(8);
    await expect(page.getByTestId('open-admin-btn')).toHaveCount(0);

    const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowHome).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `home-${vp.name}.png`) });

    // Open Puppies category and verify SEO URL + title + description
    await page.getByTestId('book-card-puppies').click();
    await expect(page).toHaveURL(/\/category\/puppies$/);
    await expect(page).toHaveTitle(/Puppies Colouring Pages.*SnugPaint/);

    // First: open a drawing, do NOT colour it, go back -> must NOT be marked Coloured!
    const uncolouredCard = page.getByTestId('page-card-sleepy-puppy-basket');
    await expect(uncolouredCard).toBeVisible();
    await uncolouredCard.click();
    await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });
    await page.getByTestId('workspace-back-btn').click();
    await expect(page).toHaveURL(/\/category\/puppies$/);
    await expect(page.getByTestId('page-card-sleepy-puppy-basket')).toHaveAttribute('data-coloured', 'false');
    await expect(page.getByTestId('coloured-badge-sleepy-puppy-basket')).toHaveCount(0);

    const pageCard = page.getByTestId('page-card-puppy-with-bone');
    await expect(pageCard).toBeVisible();
    await pageCard.click();

    // Verify individual drawing SEO URL & title
    await expect(page).toHaveURL(/\/category\/puppies\/puppy-with-bone$/);
    await expect(page).toHaveTitle(/Happy Puppy with Bone.*SnugPaint/);

    const canvas = page.getByTestId('color-canvas');
    await expect(canvas).toBeVisible();
    await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Colour with Paint Bucket + active stylus Rainbow stroke
    await page.getByTestId('tool-bucket').click();
    await page.getByTestId('swatch-#EF4444').click();
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.35);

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

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `workspace-${vp.name}.png`) });

    // Return to category and verify the COLOURED THUMBNAIL is now shown!
    await page.getByTestId('workspace-back-btn').click();
    await expect(page).toHaveURL(/\/category\/puppies$/);
    const updatedCard = page.getByTestId('page-card-puppy-with-bone');
    await expect(updatedCard).toHaveAttribute('data-coloured', 'true', { timeout: 10_000 });
    await expect(page.getByTestId('coloured-badge-puppy-with-bone')).toBeVisible();

    if (vp.name === 'desktop') {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'category-coloured-desktop.png') });
    }

    expect(errors).toEqual([]);
  });
}

test('server-side SEO URLs, dynamic sitemap.xml, legal modal & offline reload', async ({ page, context, request }) => {
  // 0. /api/version endpoint for automatic browser cache clearing on deploys
  const verRes = await request.get('/api/version');
  expect(verRes.status()).toBe(200);
  expect((await verRes.json()).version).toBe('0.0.6');

  // 1. Dynamic sitemap.xml must list categories and individual drawings
  const sm = await request.get('/sitemap.xml');
  expect(sm.status()).toBe(200);
  const smText = await sm.text();
  expect(smText).toContain('https://colouring.faleiro.uk/category/puppies');
  expect(smText).toContain('https://colouring.faleiro.uk/category/puppies/puppy-bubble-bath');

  // 2. Server-side SEO HTML injection for direct category & drawing URLs
  const catHtml = await (await request.get('/category/puppies')).text();
  expect(catHtml).toContain('Puppies Colouring Pages');
  expect(catHtml).toContain('BreadcrumbList');

  const drawHtml = await (await request.get('/category/puppies/puppy-bubble-bath')).text();
  expect(drawHtml).toContain('Puppy Bubble Bath');
  expect(drawHtml).toContain('https://colouring.faleiro.uk/category/puppies/puppy-bubble-bath');

  // 3. Direct browser navigation to a drawing URL opens it immediately
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/category/puppies/puppy-bubble-bath', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('color-canvas')).toBeVisible();
  await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

  // 4. Offline reload still works seamlessly
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('color-canvas')).toBeVisible({ timeout: 10_000 });
  await context.setOffline(false);
});
