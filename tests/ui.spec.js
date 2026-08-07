const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 驗證 UI 互動：靜音切換、放大影片、空白格點擊、Toast 通知、RWD 響應式。
// 全程封鎖外部連線。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

// --- 靜音 ---

test('靜音按鈕切換 iframe src 的 mute 參數', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 設定一個影片
  await page.evaluate(() => {
    window.app.videoUrls = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', '', ''];
    window.app.renderVideoGrid();
  });

  const iframe = page.locator('.video-cell').first().locator('iframe');
  const initialSrc = await iframe.getAttribute('src');
  expect(initialSrc).toContain('mute=1');

  // 點擊靜音按鈕（初始 isMuted=false，第一次點擊設為 true）
  await page.locator('#muteAllBtn').click();
  await expect(page.locator('#muteAllBtn')).toHaveClass(/muted/);

  const mutedSrc = await iframe.getAttribute('src');
  expect(mutedSrc).toContain('mute=1');

  // 再點一次取消靜音
  await page.locator('#muteAllBtn').click();
  await expect(page.locator('#muteAllBtn')).not.toHaveClass(/muted/);

  const unmutedSrc = await iframe.getAttribute('src');
  expect(unmutedSrc).toContain('mute=0');

  expect(errors).toEqual([]);
});

// --- 放大影片 ---

test('放大按鈕開啟覆蓋層，關閉按鈕收合', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 設定一個影片
  await page.evaluate(() => {
    window.app.videoUrls = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', '', ''];
    window.app.renderVideoGrid();
  });

  // 點擊放大按鈕
  await page.locator('.expand-btn').first().click();
  await expect(page.locator('#expandedOverlay')).toHaveClass(/active/);

  // 放大區域應有 iframe
  const expandedIframe = page.locator('#expandedVideo iframe');
  await expect(expandedIframe).toHaveCount(1);
  const src = await expandedIframe.getAttribute('src');
  expect(src).toContain('dQw4w9WgXcQ');

  // 點擊關閉按鈕
  await page.locator('#expandedClose').click();
  await expect(page.locator('#expandedOverlay')).not.toHaveClass(/active/);

  // iframe 應被移除
  await expect(page.locator('#expandedVideo iframe')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('放大覆蓋層點擊背景關閉', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  await page.evaluate(() => {
    window.app.expandVideo('dQw4w9WgXcQ');
  });
  await expect(page.locator('#expandedOverlay')).toHaveClass(/active/);

  // 點擊 overlay 背景
  await page.locator('#expandedOverlay').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('#expandedOverlay')).not.toHaveClass(/active/);

  expect(errors).toEqual([]);
});

// --- 空白格點擊 ---

test('空白影片格點擊開啟設定面板', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 確認為空白格
  await expect(page.locator('.video-cell.empty')).toHaveCount(6);

  // 點擊第一個空白格
  await page.locator('.video-cell.empty').first().click();

  // 設定面板應開啟
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  expect(errors).toEqual([]);
});

// --- Toast 通知 ---

test('套用設定後出現 success toast', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  // 打開設定面板
  await page.locator('#settingsBtn').click();

  // 填入一個網址
  await page.locator('.video-input[data-index="0"]').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

  // 套用
  await page.locator('#applyBtn').click();

  // 應出現 toast
  const toast = page.locator('.toast-container .toast');
  await expect(toast.first()).toBeVisible();
  await expect(toast.first()).toHaveClass(/success/);
  await expect(toast.first()).toHaveText(/設定已套用/);

  expect(errors).toEqual([]);
});

test('清空全部後出現 info toast', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  await page.locator('#settingsBtn').click();
  await page.locator('#clearAllBtn').click();

  const toast = page.locator('.toast-container .toast');
  await expect(toast.first()).toBeVisible();
  await expect(toast.first()).toHaveClass(/info/);
  await expect(toast.first()).toHaveText(/已清空所有網址/);

  expect(errors).toEqual([]);
});

// --- RWD 響應式佈局 ---

test('桌面寬度 (1280px) 呈現 3 欄佈局', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/index.html');

  // 驗證 video-grid 存在且有 6 個 cell
  await expect(page.locator('.video-cell')).toHaveCount(6);

  // 驗證 grid 計算樣式為 3 欄（透過取得 grid-template-columns 計算值）
  const columns = await page.evaluate(() => {
    const grid = document.querySelector('.video-grid');
    return getComputedStyle(grid).gridTemplateColumns;
  });
  // 3 欄的計算值應包含 3 個數值
  const colCount = columns.split(/\s+/).length;
  expect(colCount).toBe(3);

  expect(errors).toEqual([]);
});

test('手機直立寬度 (375px) 呈現 1 欄佈局', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/index.html');

  await expect(page.locator('.video-cell')).toHaveCount(6);

  const columns = await page.evaluate(() => {
    const grid = document.querySelector('.video-grid');
    return getComputedStyle(grid).gridTemplateColumns;
  });
  // 1 欄的計算值應只有 1 個數值
  const colCount = columns.split(/\s+/).length;
  expect(colCount).toBe(1);

  expect(errors).toEqual([]);
});

test('平板寬度 (800px) 呈現 2 欄佈局', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 800, height: 1024 });
  await page.goto('/index.html');

  await expect(page.locator('.video-cell')).toHaveCount(6);

  const columns = await page.evaluate(() => {
    const grid = document.querySelector('.video-grid');
    return getComputedStyle(grid).gridTemplateColumns;
  });
  // 2 欄的計算值應有 2 個數值
  const colCount = columns.split(/\s+/).length;
  expect(colCount).toBe(2);

  expect(errors).toEqual([]);
});

// --- 影片編號顯示 ---

test('有影片的格子顯示正確編號', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      '',
      'https://youtu.be/jNQXAC9IVRw',
      '', '', '',
    ];
    window.app.renderVideoGrid();
  });

  // 第 1 格的編號應為 "1"
  const num1 = page.locator('.video-cell').nth(0).locator('.video-number');
  await expect(num1).toHaveText('1');

  // 第 3 格的編號應為 "3"
  const num3 = page.locator('.video-cell').nth(2).locator('.video-number');
  await expect(num3).toHaveText('3');

  expect(errors).toEqual([]);
});
