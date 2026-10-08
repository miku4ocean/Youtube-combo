const { test, expect } = require('@playwright/test');
const { blockExternalRequests, collectPageErrors } = require('./helpers');

// 驗證 6 格版面可用性：三個尺寸（375/768/1440）下 grid 排列、水平捲軸、
// 以及每格 iframe 的實際寬高比。全程封鎖外部連線。
//
// 設計事實（讀 styles.css 確認）：本 app 是「多直播同時觀看牆」，桌面／橫向
// 平板刻意把 6 格塞滿單一螢幕高度、不捲動（像 multitwitch 那類看板），
// 因此桌面 3 欄 x 2 列格子的寬高比不會剛好是 16:9（由視窗尺寸決定），
// 這是設計取捨、不是 bug。但窄螢幕（≤768px）用同一招「塞滿視窗高度」
// 硬擠 6 列，會把每格壓成僅約 100~160px 高的細條（寬高比 3.7~4.8:1），
// 完全不能拿來看影片——這是本輪抓到的真 bug，已修正為：格子維持
// 16:9、grid 依內容自然增高、容器改直向捲動。

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

async function fillAllSix(page) {
  await page.evaluate(() => {
    window.app.videoUrls = [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/jNQXAC9IVRw',
      'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
      'https://www.youtube.com/live/5qap5aO4i9A',
      'a1B_c2D-e3F',
      'https://www.youtube.com/watch?v=9bZkp7q19f0',
    ];
    window.app.renderVideoGrid();
  });
}

async function measure(page) {
  return page.evaluate(() => {
    const cells = [...document.querySelectorAll('.video-cell')].map((c) => {
      const r = c.getBoundingClientRect();
      return { width: r.width, height: r.height, ratio: r.width / r.height };
    });
    return {
      cells,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
      gridCols: getComputedStyle(document.querySelector('.video-grid')).gridTemplateColumns.split(/\s+/).length,
    };
  });
}

const sizes = [
  { name: '1440px 桌面', width: 1440, height: 900 },
  { name: '768px 平板（斷點邊界）', width: 768, height: 1024 },
  { name: '375px 手機', width: 375, height: 812 },
];

for (const { name, width, height } of sizes) {
  test(`${name}：無水平捲軸`, async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto('/index.html');
    await fillAllSix(page);

    const m = await measure(page);
    expect(m.scrollWidth, `scrollWidth(${m.scrollWidth}) 不應超過 clientWidth(${m.clientWidth})`)
      .toBeLessThanOrEqual(m.clientWidth);

    expect(errors).toEqual([]);
  });
}

test('1440px 桌面：3 欄 x 2 列，格子填滿單一螢幕高度不捲動（video-wall 設計）', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html');
  await fillAllSix(page);

  const m = await measure(page);
  expect(m.gridCols).toBe(3);
  expect(m.cells).toHaveLength(6);
  // 桌面刻意塞滿視窗高度、不捲動
  expect(m.scrollHeight).toBeLessThanOrEqual(m.clientHeight);

  // 每格仍應是合理的橫向矩形（寬 > 高），不是被壓扁的細條
  for (const cell of m.cells) {
    expect(cell.ratio).toBeGreaterThan(1);
    expect(cell.height).toBeGreaterThan(150);
  }
});

test('768px（斷點邊界，1 欄）：格子維持 16:9、可直向捲動看完 6 格', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/index.html');
  await fillAllSix(page);

  const m = await measure(page);
  expect(m.gridCols).toBe(1);
  for (const cell of m.cells) {
    expect(cell.ratio, `16:9 應約為 1.78，實測 ${cell.ratio.toFixed(2)}`).toBeCloseTo(16 / 9, 1);
    // 每格寬度應等於螢幕寬（扣除格線間距後接近全寬）
    expect(cell.width).toBeGreaterThan(760 * 0.95);
  }
  // 6 格 16:9 內容總高度遠超過單一螢幕，必須可捲動才看得到全部 6 格
  expect(m.scrollHeight).toBeGreaterThan(m.clientHeight);
});

test('375px 手機：1 欄、每格寬度=螢幕寬、格子維持 16:9、可直向捲動', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/index.html');
  await fillAllSix(page);

  const m = await measure(page);
  expect(m.gridCols).toBe(1);
  expect(m.cells).toHaveLength(6);

  for (const cell of m.cells) {
    // 每格寬度 ≈ 螢幕寬（375px，扣掉左右 grid-gap）
    expect(cell.width).toBeGreaterThan(365);
    expect(cell.width).toBeLessThanOrEqual(375);
    // 16:9 寬高比（容許 grid-auto-rows 取整造成的極小誤差）
    expect(cell.ratio).toBeCloseTo(16 / 9, 1);
  }

  // 6 格內容高度必超過手機螢幕高度，需可直向捲動才「看得到全部」
  expect(m.scrollHeight).toBeGreaterThan(m.clientHeight);

  expect(errors).toEqual([]);
});

test('375px 手機：只填 1 格時，其餘 5 格空白狀態一樣維持 16:9、不因內容多寡跑版', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.evaluate(() => {
    window.app.videoUrls = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', '', '', '', '', ''];
    window.app.renderVideoGrid();
  });

  const m = await measure(page);
  expect(m.cells).toHaveLength(6);
  for (const cell of m.cells) {
    expect(cell.ratio).toBeCloseTo(16 / 9, 1);
  }
  expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth);
});

test('平板橫向（900x420，符合 landscape 斷點）：3 欄 x 2 列，格子非細條', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 420 });
  await page.goto('/index.html');
  await fillAllSix(page);

  const m = await measure(page);
  expect(m.gridCols).toBe(3);
  for (const cell of m.cells) {
    // 橫向平板高度有限，格子不會剛好 16:9，但應是合理矩形而非幾乎不可視的細條
    expect(cell.height).toBeGreaterThan(80);
    expect(cell.ratio).toBeGreaterThan(0.8);
    expect(cell.ratio).toBeLessThan(4);
  }
  expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth);
});
