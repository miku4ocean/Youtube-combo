const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 驗證設定面板完整工作流程：填寫輸入→套用→網格更新→localStorage 持久化→重載恢復。
// 全程封鎖外部連線。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('設定面板填入網址→套用→網格正確渲染 iframe', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 打開設定面板
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  // 在第一格輸入網址
  const input = page.locator('.video-input[data-index="0"]');
  await input.fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

  // 點套用
  await page.locator('#applyBtn').click();

  // 設定面板應關閉
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);

  // 第一格應有 iframe
  const iframe = page.locator('.video-cell').first().locator('iframe');
  await expect(iframe).toHaveCount(1);
  const src = await iframe.getAttribute('src');
  expect(src).toContain('dQw4w9WgXcQ');

  // 其餘 5 格為 empty
  await expect(page.locator('.video-cell.empty')).toHaveCount(5);
  await expect(page.locator('#loadedCount')).toHaveText('1');

  expect(errors).toEqual([]);
});

test('localStorage 持久化：套用設定後重載頁面，設定仍存在', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 程式化設定並儲存
  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      '', '', '', '',
    ];
    window.app.saveSettings();
  });

  // 重新載入頁面
  await page.reload();

  // 驗證影片已從 localStorage 恢復
  const urls = await page.evaluate(() => window.app.videoUrls);
  expect(urls[0]).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  expect(urls[1]).toBe('https://youtu.be/jNQXAC9IVRw');

  // 應有 2 個 iframe
  await expect(page.locator('#loadedCount')).toHaveText('2');

  expect(errors).toEqual([]);
});

test('清空全部按鈕清除所有輸入', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 先設定一些影片
  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      '', '', '', '',
    ];
    window.app.renderVideoInputs();
  });

  // 打開設定面板
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  // 確認第一格有值
  const input0 = page.locator('.video-input[data-index="0"]');
  await expect(input0).toHaveValue('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

  // 點清空全部
  await page.locator('#clearAllBtn').click();

  // 所有輸入應為空
  for (let i = 0; i < 6; i++) {
    await expect(page.locator(`.video-input[data-index="${i}"]`)).toHaveValue('');
  }

  // 內部 videoUrls 也應全空
  const urls = await page.evaluate(() => window.app.videoUrls);
  expect(urls).toEqual(['', '', '', '', '', '']);

  expect(errors).toEqual([]);
});

test('單格清空按鈕只清除該格', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 設定兩格影片
  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      '', '', '', '',
    ];
    window.app.renderVideoInputs();
  });

  // 打開設定面板
  await page.locator('#settingsBtn').click();

  // 清空第一格
  await page.locator('.clear-input-btn[data-index="0"]').click();

  // 第一格為空，第二格不受影響
  await expect(page.locator('.video-input[data-index="0"]')).toHaveValue('');
  await expect(page.locator('.video-input[data-index="1"]')).toHaveValue('https://youtu.be/jNQXAC9IVRw');

  expect(errors).toEqual([]);
});

test('設定面板點擊背景可關閉', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  // 點擊 overlay 背景（而非面板本身）
  await page.locator('#settingsOverlay').click({ position: { x: 10, y: 10 } });
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);

  expect(errors).toEqual([]);
});
