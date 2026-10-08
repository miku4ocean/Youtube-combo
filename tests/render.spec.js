const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 注意：本檔全程封鎖外部網域（見 helpers.blockExternalRequests），
// 包含 YouTube iframe 的實際連線與 Google Fonts。
// 因此「YouTube 影片是否真的播放」未經驗證，只驗證 iframe 元素
// 是否被正確建立、src 參數是否正確組裝。真實播放仍需人工在有網路
// 環境下用瀏覽器開啟確認（見 HANDOFF.md）。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('首頁基本渲染：6 格空白播放器、無 console 例外', async ({ page }) => {
  const errors = collectPageErrors(page);

  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await expect(page).toHaveTitle(/YouTube Combo/);

  const cells = page.locator('.video-cell');
  await expect(cells).toHaveCount(6);

  // 沒有任何設定時，6 格應皆為 empty 狀態
  const emptyCells = page.locator('.video-cell.empty');
  await expect(emptyCells).toHaveCount(6);

  // 狀態列顯示 0 個影片
  await expect(page.locator('#loadedCount')).toHaveText('0');

  expect(errors, `頁面出現未捕捉例外: ${errors.join('; ')}`).toEqual([]);
});

test('設定面板可開關，且無 console 例外', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);

  await page.locator('#closeSettingsBtn').click();
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);

  expect(errors).toEqual([]);
});

test('iframe 元素依 videoId 正確建立，src 參數組裝正確（不觸發真實外部連線）', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());

  const videoId = 'dQw4w9WgXcQ';
  await page.evaluate((id) => {
    window.app.videoUrls = [
      `https://www.youtube.com/watch?v=${id}`,
      '', '', '', '', '',
    ];
    window.app.renderVideoGrid();
    window.app.updateLoadedCount();
  }, videoId);

  const iframe = page.locator('.video-cell').first().locator('iframe');
  await expect(iframe).toHaveCount(1);

  const src = await iframe.getAttribute('src');
  expect(src).toBe(
    `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0`
  );

  // 其餘 5 格仍為 empty
  await expect(page.locator('.video-cell.empty')).toHaveCount(5);
  await expect(page.locator('#loadedCount')).toHaveText('1');
});

test('放大播放器 iframe src 組裝正確', async ({ page }) => {
  await page.goto('/index.html');
  const videoId = 'jNQXAC9IVRw';

  const src = await page.evaluate((id) => {
    window.app.expandVideo(id);
    return document
      .querySelector('#expandedVideo iframe')
      .getAttribute('src');
  }, videoId);

  expect(src).toBe(`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&enablejsapi=1`);
});

test('北歐銀白主題關鍵樣式元素存在（不做像素比對）', async ({ page }) => {
  await page.goto('/index.html');

  const vars = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      bgPrimary: style.getPropertyValue('--bg-primary').trim(),
      bgSecondary: style.getPropertyValue('--bg-secondary').trim(),
      bgTertiary: style.getPropertyValue('--bg-tertiary').trim(),
    };
  });

  // 北歐銀白：亮色、偏白/灰的背景色階（非深色主題）
  expect(vars.bgPrimary).toBe('#f9f8f6');
  expect(vars.bgSecondary).toBe('#ffffff');
  expect(vars.bgTertiary).toBe('#e9ecef');

  await expect(page.locator('.toolbar')).toBeVisible();
  await expect(page.locator('.logo-text')).toHaveText('YouTube Combo');
});
