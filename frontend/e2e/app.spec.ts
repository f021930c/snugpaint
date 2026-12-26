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

    // Verify Parent-Only Cookie Policy popup appears on first visit
    const cookieModal = page.getByTestId('cookie-consent-modal');
    await expect(cookieModal).toBeVisible();
    await expect(cookieModal).toContainText(/PARENTS & GUARDIANS ONLY/i);
    if (vp.name === 'desktop' || vp.name === 'mobile-portrait') {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `cookie-popup-${vp.name}.png`) });
    }
    if (vp.name === 'desktop' || vp.name === 'mobile-portrait') {
      await page.getByTestId('cookie-policy-btn').click();
      const legalModal = page.getByTestId('legal-modal');
      await expect(legalModal).toBeVisible();
      await expect(legalModal).not.toContainText('Note for Site Owner');
      await expect(legalModal).not.toContainText('/admin');
      if (vp.name === 'mobile-portrait') {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'legal-mobile-portrait.png') });
      }
      await page.getByRole('button', { name: 'Done' }).click();
      await expect(legalModal).toBeHidden();
    }
    await page.getByTestId('cookie-accept-btn').click();
    await expect(cookieModal).toBeHidden();

    const bookCards = page.locator('[data-testid^="book-card-"]');
    await expect(bookCards.first()).toBeVisible();
    expect(await bookCards.count()).toBeGreaterThanOrEqual(14);
    await expect(page.getByText('Tap, Paint & Play!')).toBeVisible();
    await expect(page.getByTestId('open-admin-btn')).toHaveCount(0);

    const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowHome).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `home-${vp.name}.png`) });

    // Verify manual Refresh button shows cute centered alert card on desktop
    if (vp.name === 'desktop') {
      await page.getByTestId('refresh-sync-btn').click();
      await expect(page.getByTestId('sync-toast')).toBeVisible({ timeout: 5_000 });
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'refresh-alert-desktop.png') });
      await page.getByRole('button', { name: 'Dismiss update message' }).click();
      await expect(page.getByTestId('sync-toast')).toBeHidden();
    }

    // Open Animals category and verify SEO URL + title
    await page.getByTestId('book-card-animals').click();
    await expect(page).toHaveURL(/\/category\/animals$/);
    await expect(page).toHaveTitle(/Animals Colouring Pages.*SnugPaint/);

    // Open a drawing, do NOT colour it, go back -> must NOT be marked Coloured!
    const uncolouredCard = page.getByTestId('page-card-fluffy-lamb');
    await expect(uncolouredCard).toBeVisible();
    await uncolouredCard.click();
    await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });
    await page.getByTestId('workspace-back-btn').click();
    await expect(page).toHaveURL(/\/category\/animals$/);
    await expect(page.getByTestId('page-card-fluffy-lamb')).toHaveAttribute('data-coloured', 'false');
    await expect(page.getByTestId('coloured-badge-fluffy-lamb')).toHaveCount(0);

    // Open Happy Piglet and colour it
    const pageCard = page.getByTestId('page-card-happy-piglet');
    await expect(pageCard).toBeVisible();
    await pageCard.click();

    await expect(page).toHaveURL(/\/category\/animals\/happy-piglet$/);
    await expect(page).toHaveTitle(/Happy Piglet.*SnugPaint/);

    const canvas = page.getByTestId('color-canvas');
    await expect(canvas).toBeVisible();
    await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Test Rainbow Custom Colour Picker on desktop
    if (vp.name === 'desktop') {
      await page.getByTestId('rainbow-colour-picker-btn').click();
      const picker = page.getByTestId('rainbow-colour-picker-modal');
      await expect(picker).toBeVisible();
      const hueBox = await page.getByTestId('rainbow-hue-bar').boundingBox();
      expect(hueBox).not.toBeNull();
      await page.mouse.click(hueBox!.x + hueBox!.width * 0.45, hueBox!.y + hueBox!.height * 0.5);
      const svBox = await page.getByTestId('rainbow-sv-box').boundingBox();
      expect(svBox).not.toBeNull();
      await page.mouse.click(svBox!.x + svBox!.width * 0.72, svBox!.y + svBox!.height * 0.25);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'rainbow-picker-desktop.png') });
      await page.getByTestId('rainbow-picker-confirm-btn').click();
      await expect(picker).toBeHidden();
    }

    // Paint Bucket drag/scroll must NOT drop paint (undo stays disabled), then clean tap fills!
    await page.getByTestId('tool-bucket').click();
    await page.getByTestId('swatch-#EC4899').click();
    await page.mouse.move(box!.x + box!.width * 0.4, box!.y + box!.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.65, box!.y + box!.height * 0.5, { steps: 5 });
    await page.mouse.up();
    await expect(page.getByTestId('undo-btn')).toBeDisabled();

    // Clean Paint Bucket tap fills (piglet tummy at 0.65, 0.58) + active stylus Rainbow stroke
    await page.mouse.click(box!.x + box!.width * 0.65, box!.y + box!.height * 0.58);
    await expect(page.getByTestId('undo-btn')).toBeEnabled();

    await page.getByTestId('tool-rainbow').click();
    // Verify floating brush thickness popover appears above tools and hides when a dot is selected
    const sizePopover = page.getByTestId('brush-size-popover');
    await expect(sizePopover).toBeVisible();
    await page.getByTestId('brush-size-lg').click();
    await expect(sizePopover).toBeHidden();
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
        y0: box!.y + box!.height * 0.25,
        x1: box!.x + box!.width * 0.7,
        y1: box!.y + box!.height * 0.28,
      },
    );

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `workspace-${vp.name}.png`) });

    // Return to category and verify the COLOURED THUMBNAIL is shown
    await page.getByTestId('workspace-back-btn').click();
    await expect(page).toHaveURL(/\/category\/animals$/);
    await expect(page.getByTestId('page-card-happy-piglet')).toHaveAttribute('data-coloured', 'true', { timeout: 10_000 });
    await expect(page.getByTestId('coloured-badge-happy-piglet')).toBeVisible();

    if (vp.name === 'desktop') {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'category-coloured-desktop.png') });
    }

    expect(errors).toEqual([]);
  });
}

test('server-side SEO URLs, dynamic sitemap.xml, version endpoint & offline reload', async ({ page, context, request }) => {
  const verRes = await request.get('/api/version');
  expect(verRes.status()).toBe(200);
  expect((await verRes.json()).version).toBe('0.0.33');

  for (const legalPath of ['/privacy', '/terms', '/cookies']) {
    const lr = await request.get(legalPath);
    expect(lr.status()).toBe(200);
    expect(await lr.text()).toContain('f021930c@gmail.com');
  }

  const sm = await request.get('/sitemap.xml');
  expect(sm.status()).toBe(200);
  const smText = await sm.text();
  expect(smText).toContain('https://colouring.faleiro.uk/category/animals');
  expect(smText).toContain('https://colouring.faleiro.uk/category/animals/happy-piglet');

  const catHtml = await (await request.get('/category/animals')).text();
  expect(catHtml).toContain('Animals Colouring Pages');
  expect(catHtml).toContain('BreadcrumbList');

  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/category/animals/happy-piglet', { waitUntil: 'networkidle' });
  await page.getByTestId('cookie-accept-btn').click();
  await expect(page.getByTestId('color-canvas')).toBeVisible();
  await expect(page.getByText('Opening page…')).toBeHidden({ timeout: 10_000 });

  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('color-canvas')).toBeVisible({ timeout: 10_000 });
  await context.setOffline(false);

  // Verify standalone legal pages work directly in browser even AFTER Service Worker is active!
  for (const [legalPath, heading] of [
    ['/privacy', 'Privacy Policy'],
    ['/terms', 'Terms & Conditions'],
    ['/cookies', 'Cookie Policy'],
  ] as const) {
    await page.goto(legalPath, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText(heading);
    await expect(page.locator('body')).toContainText('f021930c@gmail.com');
  }
});
