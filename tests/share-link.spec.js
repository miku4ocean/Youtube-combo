const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 驗證重點：「分享連結」編解碼 round-trip。
//
// 實作事實（讀 app.js 確認）：shareSettings() 不是把原始輸入文字整包編碼進網址，
// 而是先用 extractVideoId() 從每個輸入解析出 11 碼 YouTube videoId，
// 只把「成功解析出的 videoId」用逗號接起來放進 ?videos= 參數；
// 解析失敗（例如中文標題、非 YouTube 網址、過長亂碼）一律變成空字串。
// checkUrlParams() 解碼時也是直接照抄 decodeURIComponent 後的字串回填。
//
// 因此本測試組的「完全一致」基準，是以 app 本身的 extractVideoId() 當作
// ground truth 算出每個原始輸入「預期能存活的 videoId」（解析失敗則預期為
// 空字串——這是設計上刻意的行為，不是 bug），再跟「產生分享連結→清空→
// 用該連結重新載入」後 app.videoUrls 的實際結果逐一比對。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

/**
 * 對指定的 6 格設定跑一次「產生分享連結 → 用該連結重新載入」，
 * 回傳 { shareUrl, expectedIds, decoded }。
 */
async function roundTrip(page, urls) {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const { shareUrl, expectedIds } = await page.evaluate((inputUrls) => {
    window.app.videoUrls = [...inputUrls];
    let captured = null;
    navigator.clipboard.writeText = (text) => {
      captured = text;
      return Promise.resolve();
    };
    window.app.shareSettings();
    const expectedIds = inputUrls.map((u) => window.app.extractVideoId(u) || '');
    return { shareUrl: captured, expectedIds };
  }, urls);

  expect(shareUrl, '應成功產生分享連結（至少一格有效影片）').toBeTruthy();

  await page.goto(shareUrl);
  const decoded = await page.evaluate(() => window.app.videoUrls);

  return { shareUrl, expectedIds, decoded };
}

const cases = [
  {
    name: '單一標準 watch 網址',
    urls: ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', '', ''],
  },
  {
    name: 'youtu.be 短網址',
    urls: ['https://youtu.be/jNQXAC9IVRw', '', '', '', '', ''],
  },
  {
    name: 'embed 嵌入網址',
    urls: ['https://www.youtube-nocookie.com/embed/M7lc1UVf-VE', '', '', '', '', ''],
  },
  {
    name: 'live 直播網址',
    urls: ['https://www.youtube.com/live/5qap5aO4i9A', '', '', '', '', ''],
  },
  {
    name: '裸 videoId（含底線與連字號邊界字元）',
    urls: ['a1B_c2D-e3F', '', '', '', '', ''],
  },
  {
    name: '六格全部填滿、格式混合',
    urls: [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
      'https://www.youtube.com/live/5qap5aO4i9A',
      'a1B_c2D-e3F',
      'https://www.youtube.com/watch?v=9bZkp7q19f0',
    ],
  },
  {
    name: '網址含 & # 等 URL 敏感字元（附加查詢參數與錨點）',
    urls: [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL83&t=90s#foo',
      '', '', '', '', '',
    ],
  },
  {
    name: '中文標題（非合法 YouTube 網址，預期解析失敗→空字串，非 bug）',
    urls: ['測試直播標題🎬第一集', 'https://youtu.be/jNQXAC9IVRw', '', '', '', ''],
  },
  {
    name: '超長亂碼字串（5000 字元，預期不進入分享網址、不當機）',
    urls: ['x'.repeat(5000), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', ''],
  },
  {
    name: '空值與有效值混合',
    urls: ['', '', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', ''],
  },
];

for (const { name, urls } of cases) {
  test(`分享連結 round-trip：${name}`, async ({ page }) => {
    const errors = collectPageErrors(page);
    const { expectedIds, decoded } = await roundTrip(page, urls);

    expect(decoded).toEqual(expectedIds);
    expect(errors, `round-trip 過程出現未捕捉例外: ${errors.join('; ')}`).toEqual([]);
  });
}

test('全部欄位皆無效時，分享會顯示錯誤提示且不呼叫剪貼簿', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const { captured, toastText } = await page.evaluate(() => {
    window.app.videoUrls = ['', '測試中文', '', '', '', ''];
    let captured = null;
    navigator.clipboard.writeText = (text) => {
      captured = text;
      return Promise.resolve();
    };
    window.app.shareSettings();
    const toast = document.querySelector('.toast-container .toast');
    return { captured, toastText: toast ? toast.textContent : null };
  });

  expect(captured).toBeNull();
  expect(toastText).toContain('請先輸入至少一個有效的 YouTube 網址');
});

test('分享連結網址中的畸形 %編碼不會讓頁面當機（app 內部已有 try/catch）', async ({ page }) => {
  const errors = collectPageErrors(page);
  // %E0%A4%A 是不完整的百分比編碼序列，decodeURIComponent 對它會丟 URIError；
  // 依 app.js checkUrlParams() 的實作，這會被內部 try/catch 接住並 console.error，
  // 不應該變成未捕捉例外（pageerror）。
  await page.goto('/index.html?videos=%E0%A4%A,,,,,');
  await page.waitForLoadState('domcontentloaded');

  await expect(page.locator('.video-cell')).toHaveCount(6);
  expect(errors, `畸形 %編碼不應造成未捕捉例外: ${errors.join('; ')}`).toEqual([]);
});

test('分享連結帶入偽造逗號/井號/百分比等敏感字元不會當機，且無法解析成有效影片', async ({ page }) => {
  const errors = collectPageErrors(page);
  // 第一格解碼後為 "dQw4w9WgXcQ,test#&%"（%2C/%23/%26/%25 都是合法百分比編碼，
  // decodeURIComponent 可正常還原，但整串不符合 11 碼 videoId 格式，預期落地為空格子）。
  await page.goto('/index.html?videos=dQw4w9WgXcQ%2Ctest%23%26%25,,,,,');
  await page.waitForLoadState('domcontentloaded');

  await expect(page.locator('.video-cell')).toHaveCount(6);
  await expect(page.locator('.video-cell.empty')).toHaveCount(6);
  expect(errors).toEqual([]);
});
