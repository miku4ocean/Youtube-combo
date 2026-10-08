const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 端到端操作流程：開首頁→第 1 格輸入→6 格皆輸入→分享→開啟分享連結→
// 6 格各自載入對應網址，並驗證 iframe src 組裝格式正確。
// 全程封鎖外部連線（page.route），不觸發真實 YouTube 連線；
// 只驗證「使用者操作 → DOM/iframe src → 分享連結 → 重新載入」這條鏈路是否正確銜接。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('完整流程：首頁→第1格輸入→套用→6格皆輸入→套用→分享→開啟分享連結→6格內容與iframe src皆正確', async ({ page }) => {
  const errors = collectPageErrors(page);

  // 1) 開首頁（乾淨狀態）
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('.video-cell')).toHaveCount(6);
  await expect(page.locator('.video-cell.empty')).toHaveCount(6);

  // 2) 在第 1 格輸入 YouTube URL 並套用（先驗證單格流程可用）
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsOverlay')).toHaveClass(/active/);
  await page.locator('.video-input[data-index="0"]').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await page.locator('#applyBtn').click();
  await expect(page.locator('#settingsOverlay')).not.toHaveClass(/active/);

  await expect(page.locator('.video-cell.empty')).toHaveCount(5);
  await expect(page.locator('#loadedCount')).toHaveText('1');

  const firstIframeSrc = await page.locator('.video-cell').first().locator('iframe').getAttribute('src');
  expect(firstIframeSrc).toBe(
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&enablejsapi=1&rel=0'
  );

  // 3) 回到設定面板，把剩餘 5 格也填上不同的網址格式
  const sixUrls = [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ', // 已填的第 1 格，維持不變
    'https://youtu.be/jNQXAC9IVRw',                 // 短網址
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',    // 嵌入網址
    'https://www.youtube.com/live/5qap5aO4i9A',     // 直播網址
    'a1B_c2D-e3F',                                   // 裸 videoId
    'https://www.youtube.com/watch?v=9bZkp7q19f0&list=PLxyz', // 帶額外查詢參數
  ];
  const expectedIds = ['dQw4w9WgXcQ', 'jNQXAC9IVRw', 'M7lc1UVf-VE', '5qap5aO4i9A', 'a1B_c2D-e3F', '9bZkp7q19f0'];

  await page.locator('#settingsBtn').click();
  for (let i = 1; i < 6; i++) {
    await page.locator(`.video-input[data-index="${i}"]`).fill(sixUrls[i]);
  }
  await page.locator('#applyBtn').click();

  // 6 格皆應載入，無空白格
  await expect(page.locator('.video-cell.empty')).toHaveCount(0);
  await expect(page.locator('#loadedCount')).toHaveText('6');

  // 逐格驗證 iframe src 組裝格式：https://www.youtube-nocookie.com/embed/{id}?autoplay=1&mute=1&enablejsapi=1&rel=0
  const srcs = await page.locator('.video-cell iframe').evaluateAll((els) => els.map((el) => el.getAttribute('src')));
  expect(srcs).toEqual(
    expectedIds.map((id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&enablejsapi=1&rel=0`)
  );

  // 4) 按分享→產出分享連結
  await page.locator('#settingsBtn').click();
  let capturedShareUrl = null;
  await page.exposeFunction('__captureShareUrl', (text) => { capturedShareUrl = text; });
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text) => {
      window.__captureShareUrl(text);
      return Promise.resolve();
    };
  });
  await page.locator('#shareBtn').click();

  await expect(page.locator('.toast-container .toast').last()).toContainText('分享連結已複製到剪貼簿');
  expect(capturedShareUrl).toBeTruthy();

  const shareUrlObj = new URL(capturedShareUrl);
  expect(shareUrlObj.pathname).toBe('/index.html');
  expect(shareUrlObj.searchParams.get('videos').split(',')).toEqual(expectedIds);

  // 5) 開啟分享連結（模擬全新分頁開啟，等同貼上網址列後按 Enter）
  const context2 = await page.context();
  const page2 = await context2.newPage();
  await blockExternalRequests(page2);
  const errors2 = collectPageErrors(page2);

  await page2.goto(capturedShareUrl);
  await page2.waitForLoadState('domcontentloaded');

  // 6 格各自載入對應 URL：驗證 videoUrls、DOM 空格數、iframe src 組裝格式
  const decoded = await page2.evaluate(() => window.app.videoUrls);
  expect(decoded).toEqual(expectedIds);

  await expect(page2.locator('.video-cell.empty')).toHaveCount(0);
  await expect(page2.locator('#loadedCount')).toHaveText('6');

  const srcs2 = await page2.locator('.video-cell iframe').evaluateAll((els) => els.map((el) => el.getAttribute('src')));
  expect(srcs2).toEqual(
    expectedIds.map((id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&enablejsapi=1&rel=0`)
  );

  expect(errors, `原分頁出現未捕捉例外: ${errors.join('; ')}`).toEqual([]);
  expect(errors2, `分享連結分頁出現未捕捉例外: ${errors2.join('; ')}`).toEqual([]);

  await page2.close();
});
