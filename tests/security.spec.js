// 安全回歸：分享連結／localStorage 內容不得造成屬性注入（XSS），嵌入需用 youtube-nocookie。
const { test, expect } = require('@playwright/test');
const { blockExternalRequests } = require('./helpers');

test('分享連結帶入含引號的惡意內容，不會注入屬性或執行腳本', async ({ page }) => {
  await blockExternalRequests(page);
  const payload = '"><img src=x onerror="window.__xss=1">';
  await page.goto('/index.html?videos=' + encodeURIComponent(encodeURIComponent(payload)));
  await page.click('#settingsBtn');
  await expect(page.locator('.video-input[data-index="0"]')).toHaveValue(payload);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  expect(await page.locator('.video-input-group img').count()).toBe(0);
});

test('嵌入 iframe 使用 youtube-nocookie.com', async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto('/index.html?videos=dQw4w9WgXcQ');
  const src = await page.locator('.video-cell iframe').first().getAttribute('src');
  expect(src.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe(true);
});

test('空白格可用鍵盤 Enter 開啟設定', async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto('/index.html');
  await page.locator('.video-cell.empty').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);
});
