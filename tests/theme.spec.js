const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors, computeContrastForSelectors } = require('./helpers');

// 北歐銀白主題品質驗證：CSS 變數正確性 + 實測 WCAG AA 對比度（≥4.5:1，一般文字）。
//
// 注意：本專案沒有實作深色模式切換（styles.css / app.js 皆無
// prefers-color-scheme 或 data-theme 相關程式碼），只有單一亮色「北歐銀白」
// 主題，因此本檔不驗深色模式（無此功能可驗）。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test('CSS 變數：北歐銀白色階正確（亮色系、非深色主題）', async ({ page }) => {
  await page.goto('/index.html');

  const vars = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const names = [
      '--bg-primary', '--bg-secondary', '--bg-tertiary',
      '--text-primary', '--text-secondary', '--text-tertiary', '--text-muted',
      '--accent-primary', '--accent-secondary',
    ];
    const out = {};
    for (const n of names) out[n] = style.getPropertyValue(n).trim();
    return out;
  });

  expect(vars['--bg-primary']).toBe('#f9f8f6');
  expect(vars['--bg-secondary']).toBe('#ffffff');
  expect(vars['--bg-tertiary']).toBe('#e9ecef');
  expect(vars['--text-primary']).toBe('#212529');
  expect(vars['--text-secondary']).toBe('#495057');

  // 亮色主題基本前提：背景色亮度必須明顯高於文字色亮度
  const toLuminance = (hex) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (r + g + b) / 3;
  };
  expect(toLuminance(vars['--bg-primary'])).toBeGreaterThan(toLuminance(vars['--text-primary']));
});

test('無深色模式切換功能（單一亮色主題，非缺失，記錄現況）', async ({ page }) => {
  await page.goto('/index.html');
  const hasDarkModeSupport = await page.evaluate(() => {
    const stylesheets = [...document.styleSheets];
    let hasMediaQuery = false;
    try {
      for (const sheet of stylesheets) {
        for (const rule of sheet.cssRules) {
          if (rule.media && [...rule.media].some((m) => m.includes('prefers-color-scheme'))) {
            hasMediaQuery = true;
          }
        }
      }
    } catch (e) {
      // 跨網域樣式表可能擋讀取，本專案零外部樣式表依賴，理論上不會發生
    }
    return hasMediaQuery || document.documentElement.hasAttribute('data-theme');
  });
  expect(hasDarkModeSupport).toBe(false);
});

test('WCAG AA 對比度：主要可讀文字皆 ≥ 4.5:1', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 開啟設定面板讓 .tip、.settings-description 等元素進入 DOM 可測狀態，
  // 並確保有空白格（.empty-text）可測。
  await page.evaluate(() => {
    window.app.videoUrls = Array(6).fill('');
    window.app.renderVideoGrid();
    window.app.openSettings();
  });

  const selectors = [
    '.status-text',              // 頂部「已載入 N 個影片」
    '.empty-text',                // 空白格提示文字「點擊設定影片 N」
    '.tip',                       // 設定面板底部提示
    '.settings-description',      // 設定面板說明文字
    '.video-input-label',         // 「影片 N」標籤
    '.video-input',                // 輸入框內文字
    '.action-btn.primary',        // 「套用設定」白字/深底按鈕
    '.toolbar-btn.primary',       // 工具列「設定」白字/深底按鈕
  ];

  const results = await page.evaluate(computeContrastForSelectors, selectors);

  const failures = [];
  for (const sel of selectors) {
    const r = results[sel];
    expect(r, `找不到元素：${sel}`).not.toBeNull();
    if (r.contrast < 4.5) {
      failures.push(`${sel}: ${r.contrast.toFixed(2)}:1 (color=${r.color}, ${r.fontSize}/${r.fontWeight})`);
    }
  }

  expect(failures, `以下元素對比度未達 WCAG AA 4.5:1：\n${failures.join('\n')}`).toEqual([]);
});

test('WCAG AA 對比度：空白格文字與提示文字實測數值（回歸測試，鎖定本輪修復結果）', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => {
    window.app.videoUrls = Array(6).fill('');
    window.app.renderVideoGrid();
    window.app.openSettings();
  });

  const results = await page.evaluate(computeContrastForSelectors, ['.empty-text', '.tip']);

  // 修復前使用 --text-muted (#adb5bd)：.empty-text 實測僅 2.07:1、.tip 僅 1.94:1，
  // 皆未達 WCAG AA 門檻。修復後改用 --text-secondary，應有充足margin。
  expect(results['.empty-text'].contrast).toBeGreaterThanOrEqual(4.5);
  expect(results['.tip'].contrast).toBeGreaterThanOrEqual(4.5);
});
