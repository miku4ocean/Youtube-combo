const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 補充分享連結 round-trip 的邊界情境，聚焦於 HANDOFF 交辦包指定的四類：
// 1) 6 格全填 vs 只填 1 格的 URL 結構
// 2) 極長 URL（6 格各用長字串自訂內容）
// 3) 全中文內容的分享連結
// 4) 「複製→貼上→開啟」完整流程——包含裝置上已有舊設定（localStorage）時，
//    分享連結是否仍能準確覆蓋畫面，而不是被舊資料污染（這是本輪抓到的真 bug）。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('分享連結結構：只填第 1 格時，網址僅含 1 個非空 videoId、其餘 5 個為空字串', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const shareUrl = await page.evaluate(() => {
    window.app.videoUrls = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', '', ''];
    let captured = null;
    navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
    window.app.shareSettings();
    return captured;
  });

  const url = new URL(shareUrl);
  const videosParam = url.searchParams.get('videos');
  const segments = videosParam.split(',');

  expect(segments).toHaveLength(6);
  expect(segments[0]).toBe('dQw4w9WgXcQ');
  expect(segments.slice(1)).toEqual(['', '', '', '', '']);

  expect(errors).toEqual([]);
});

test('分享連結結構：6 格全填時，網址含 6 個對應 videoId、順序不變', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const urls = [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/jNQXAC9IVRw',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
    'https://www.youtube.com/live/5qap5aO4i9A',
    'a1B_c2D-e3F',
    'https://www.youtube.com/watch?v=9bZkp7q19f0',
  ];
  const expectedIds = ['dQw4w9WgXcQ', 'jNQXAC9IVRw', 'M7lc1UVf-VE', '5qap5aO4i9A', 'a1B_c2D-e3F', '9bZkp7q19f0'];

  const shareUrl = await page.evaluate((inputUrls) => {
    window.app.videoUrls = [...inputUrls];
    let captured = null;
    navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
    window.app.shareSettings();
    return captured;
  }, urls);

  const url = new URL(shareUrl);
  const segments = url.searchParams.get('videos').split(',');
  expect(segments).toEqual(expectedIds);

  expect(errors).toEqual([]);
});

test('極長 URL：6 格各塞入 100 字元自訂字串（非合法 videoId），分享連結仍能正確產生且不當機', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 6 格：第 1 格放合法連結（確保 shareSettings 不會因「全無效」而擋下），
  // 其餘 5 格放 100 字元的長字串（非法 videoId，預期解析為空字串）。
  const longStr = 'x'.repeat(100);
  const urls = [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    longStr, longStr, longStr, longStr, longStr,
  ];

  const { shareUrl, urlLength } = await page.evaluate((inputUrls) => {
    window.app.videoUrls = [...inputUrls];
    let captured = null;
    navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
    window.app.shareSettings();
    return { shareUrl: captured, urlLength: captured ? captured.length : 0 };
  }, urls);

  expect(shareUrl).toBeTruthy();
  // 100 字元長字串不是合法 videoId，不應該被塞進網址（網址應該很短，只含 1 個有效 id）
  expect(urlLength).toBeLessThan(200);

  await page.goto(shareUrl);
  const decoded = await page.evaluate(() => window.app.videoUrls);
  expect(decoded).toEqual(['dQw4w9WgXcQ', '', '', '', '', '']);

  expect(errors).toEqual([]);
});

test('全中文分享情境：6 格皆為中文標題（無合法 YouTube 網址）時，分享會擋下且不產生連結', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const chineseTitles = [
    '晚間新聞直播｜今日重點整理',
    '線上讀書會：一起讀《紅樓夢》',
    '深夜聊天室～歡迎留言',
    '料理實況：家常台菜特輯',
    '遊戲實況：一起打通關',
    '音樂直播：抒情歌單放送中',
  ];

  const { captured, toastText } = await page.evaluate((titles) => {
    window.app.videoUrls = [...titles];
    let captured = null;
    navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
    window.app.shareSettings();
    const toast = document.querySelector('.toast-container .toast');
    return { captured, toastText: toast ? toast.textContent : null };
  }, chineseTitles);

  // 六格中文標題都不是合法 YouTube 網址，extractVideoId 全部回傳 null，
  // 依 app.js 設計應顯示錯誤 toast、不呼叫剪貼簿——這是既有設計，非 bug，
  // 但值得留一個回歸測試確保「全中文輸入」這個真實使用情境不會誤判為有效。
  expect(captured).toBeNull();
  expect(toastText).toContain('請先輸入至少一個有效的 YouTube 網址');

  expect(errors).toEqual([]);
});

test('全中文＋合法連結混合：中文標題與 YouTube 網址並存時，只有合法網址的 videoId 存活', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const urls = [
    '中文標題完全沒有網址',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    '直播主：深夜廣播電台🎙️',
    'https://youtu.be/jNQXAC9IVRw',
    '',
    '這是一段包含特殊符號的中文：《標題》【重點】',
  ];

  const shareUrl = await page.evaluate((inputUrls) => {
    window.app.videoUrls = [...inputUrls];
    let captured = null;
    navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
    window.app.shareSettings();
    return captured;
  }, urls);

  expect(shareUrl).toBeTruthy();
  await page.goto(shareUrl);
  const decoded = await page.evaluate(() => window.app.videoUrls);
  expect(decoded).toEqual(['', 'dQw4w9WgXcQ', '', 'jNQXAC9IVRw', '', '']);

  expect(errors).toEqual([]);
});

// --- 真 bug 回歸測試：分享連結「複製→貼上→開啟」完整流程 ---
//
// 情境重現（本輪實測發現的真問題）：
// 1. 使用者在裝置上原本已經設定並套用了 6 格影片（存進 localStorage）。
// 2. 之後只想分享「其中 1 支影片」給朋友，於是清空其餘 5 格、按下分享，
//    產生的連結網址是 ?videos=<id>,,,,,（其餘 5 段刻意留空）。
// 3. 朋友（或自己稍後）在「同一個瀏覽器」打開這個分享連結。
//
// 修復前：checkUrlParams() 用 `if (urls[i]) this.videoUrls[i] = urls[i]`，
// 對於分享連結中「存在但是空字串」的欄位會整段跳過、不覆蓋，
// 於是 localStorage 裡舊的 5 支影片復活，畫面變成「新 1 支 + 舊 5 支」，
// 而不是分享連結實際指定的「只有 1 支、其餘全空」。
// 修復後：只要該欄位在網址中有出現（即使是空字串）就一律覆蓋。
test('真 bug 回歸：分享連結刻意留空的格子，開啟時必須清空該裝置上的舊 localStorage 資料', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 步驟 1：裝置上已有舊設定並套用（寫入 localStorage）
  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
      'https://www.youtube.com/live/5qap5aO4i9A',
      'a1B_c2D-e3F',
      'https://www.youtube.com/watch?v=9bZkp7q19f0',
    ];
    window.app.saveSettings();
  });

  // 步驟 2＋3：在同一個瀏覽器打開「只指定第 1 格、其餘刻意留空」的分享連結
  await page.goto('/index.html?videos=dQw4w9WgXcQ,,,,,');
  await page.waitForLoadState('domcontentloaded');

  const decoded = await page.evaluate(() => window.app.videoUrls);
  expect(decoded, '分享連結刻意留空的 5 格不應該被舊 localStorage 資料復活').toEqual([
    'dQw4w9WgXcQ', '', '', '', '', '',
  ]);

  // 畫面上也應該只有 1 格有影片、其餘 5 格是空白狀態
  await expect(page.locator('.video-cell.empty')).toHaveCount(5);
  await expect(page.locator('#loadedCount')).toHaveText('1');

  expect(errors).toEqual([]);
});

test('真 bug 回歸：分享連結只涵蓋前 2 格時（URL 只有 2 段），第 3～6 格的舊資料不受影響（設計上的合理行為）', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
      'https://www.youtube.com/live/5qap5aO4i9A',
      'a1B_c2D-e3F',
      'https://www.youtube.com/watch?v=9bZkp7q19f0',
    ];
    window.app.saveSettings();
  });

  // 這個連結字串本身只有 2 段（非 app 產生的完整 6 段連結），
  // 對照 app.js 的實作：urls.length 只有 2，迴圈只跑 i=0,1，
  // 第 3～6 格（index 2~5）完全不在覆蓋範圍內，理應維持舊值——
  // 這與「涵蓋在內但為空字串」的欄位（上一個測試案例）行為不同，是刻意的設計，非 bug。
  await page.goto('/index.html?videos=zzzzzzzzzzz,yyyyyyyyyyy');
  await page.waitForLoadState('domcontentloaded');

  const decoded = await page.evaluate(() => window.app.videoUrls);
  expect(decoded).toEqual([
    'zzzzzzzzzzz',
    'yyyyyyyyyyy',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
    'https://www.youtube.com/live/5qap5aO4i9A',
    'a1B_c2D-e3F',
    'https://www.youtube.com/watch?v=9bZkp7q19f0',
  ]);

  expect(errors).toEqual([]);
});

test('完整流程：產生分享連結→在乾淨瀏覽器分頁開啟→6 格內容與畫面渲染皆與原設定一致', async ({ browser }) => {
  const context1 = await browser.newContext();
  const page1 = await context1.newPage();
  await blockExternalRequests(page1);
  await page1.goto('/index.html');
  await page1.evaluate(() => localStorage.clear());
  await page1.reload();

  const urls = [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    '',
    'https://youtu.be/jNQXAC9IVRw',
    '',
    'a1B_c2D-e3F',
    '',
  ];

  const shareUrl = await page1.evaluate((inputUrls) => {
    window.app.videoUrls = [...inputUrls];
    let captured = null;
    navigator.clipboard.writeText = (text) => { captured = text; return Promise.resolve(); };
    window.app.shareSettings();
    return captured;
  }, urls);

  expect(shareUrl).toBeTruthy();
  await context1.close();

  // 全新的瀏覽器情境（等同「朋友的裝置」，完全沒有舊 localStorage）
  const context2 = await browser.newContext();
  const page2 = await context2.newPage();
  await blockExternalRequests(page2);
  const errors = collectPageErrors(page2);

  await page2.goto(shareUrl);
  await page2.waitForLoadState('domcontentloaded');

  const decoded = await page2.evaluate(() => window.app.videoUrls);
  expect(decoded).toEqual(['dQw4w9WgXcQ', '', 'jNQXAC9IVRw', '', 'a1B_c2D-e3F', '']);

  // 畫面渲染：3 格有 iframe、3 格空白
  await expect(page2.locator('.video-cell.empty')).toHaveCount(3);
  const iframeSrcs = await page2.locator('.video-cell iframe').evaluateAll(
    (els) => els.map((el) => el.getAttribute('src'))
  );
  expect(iframeSrcs).toEqual([
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&enablejsapi=1&rel=0',
    'https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?autoplay=1&mute=1&enablejsapi=1&rel=0',
    'https://www.youtube-nocookie.com/embed/a1B_c2D-e3F?autoplay=1&mute=1&enablejsapi=1&rel=0',
  ]);

  expect(errors).toEqual([]);
  await context2.close();
});
