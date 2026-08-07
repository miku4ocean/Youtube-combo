const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 驗證鍵盤快捷鍵：ESC 關閉設定面板／放大檢視、M 靜音切換、F 全螢幕切換。
// 全程封鎖外部連線，不對 YouTube 發真請求。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('ESC 關閉設定面板', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 打開設定面板
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  // 按 ESC 關閉
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);

  expect(errors).toEqual([]);
});

test('ESC 關閉放大影片覆蓋層', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 程式化打開放大覆蓋層
  await page.evaluate(() => {
    window.app.expandVideo('dQw4w9WgXcQ');
  });
  await expect(page.locator('#expandedOverlay')).toHaveClass(/active/);

  // 按 ESC 關閉
  await page.keyboard.press('Escape');
  await expect(page.locator('#expandedOverlay')).not.toHaveClass(/active/);

  // 放大覆蓋層內的 iframe 應被清除
  await expect(page.locator('#expandedVideo iframe')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('ESC 優先關閉放大影片（若兩者皆開），設定面板維持開啟', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 同時打開設定面板與放大覆蓋層
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  await page.evaluate(() => {
    window.app.expandVideo('dQw4w9WgXcQ');
  });
  await expect(page.locator('#expandedOverlay')).toHaveClass(/active/);

  // 第一次 ESC：關閉放大覆蓋層
  await page.keyboard.press('Escape');
  await expect(page.locator('#expandedOverlay')).not.toHaveClass(/active/);
  // 設定面板應仍開啟
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  // 第二次 ESC：關閉設定面板
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);

  expect(errors).toEqual([]);
});

test('M 鍵切換靜音狀態（非在輸入框內時）', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 先設定一個影片以產生 iframe
  await page.evaluate(() => {
    window.app.videoUrls = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', '', ''];
    window.app.renderVideoGrid();
  });

  // 確認初始非靜音
  await expect(page.locator('#muteAllBtn')).not.toHaveClass(/muted/);

  // 按 M 切換靜音
  await page.keyboard.press('m');
  await expect(page.locator('#muteAllBtn')).toHaveClass(/muted/);

  // 再按 M 取消靜音
  await page.keyboard.press('m');
  await expect(page.locator('#muteAllBtn')).not.toHaveClass(/muted/);

  expect(errors).toEqual([]);
});

test('M 鍵在輸入框內不觸發靜音', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 打開設定面板
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  // 點擊輸入框讓它取得焦點，再用 input.press 確保按鍵發送到 input 元素
  const input = page.locator('.video-input').first();
  await input.click();
  await input.press('m');

  // 靜音不應被觸發
  await expect(page.locator('#muteAllBtn')).not.toHaveClass(/muted/);

  // 輸入框應有 'm' 字元
  await expect(input).toHaveValue('m');

  expect(errors).toEqual([]);
});
