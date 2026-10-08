const { test, expect } = require('@playwright/test');
const { blockExternalRequests } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('輸入無效網址 → 顯示中文錯誤、aria-invalid；套用被擋下', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#settingsBtn').click();
  const input = page.locator('.video-input[data-index="0"]');
  await input.fill('https://example.com/not-youtube');
  const err = page.locator('#videoError0');
  await expect(err).toBeVisible();
  await expect(err).toContainText('不是有效的 YouTube 網址');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await page.screenshot({ path: (process.env.SHOT_DIR || '/tmp') + '/invalid-' + page.viewportSize().width + '.png' });

  await page.locator('#applyBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);
  await expect(page.locator('#toastContainer')).toContainText('網址無效');

  // 修正為有效網址 → 錯誤消失、可套用
  await input.fill('https://youtu.be/dQw4w9WgXcQ');
  await expect(err).toBeHidden();
  await expect(input).not.toHaveAttribute('aria-invalid', 'true');
  await page.locator('#applyBtn').click();
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);
});

test('375 寬無效網址無水平捲動', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/index.html');
  await page.locator('#settingsBtn').click();
  await page.locator('.video-input[data-index="0"]').fill('abc');
  await expect(page.locator('#videoError0')).toBeVisible();
  await page.screenshot({ path: (process.env.SHOT_DIR || '/tmp') + '/invalid-375.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});
