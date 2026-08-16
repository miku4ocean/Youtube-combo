// 共用測試輔助：封鎖所有外部網域請求（含 youtube.com、Google Fonts），
// 確保驗收過程完全不連外部網站，符合交辦包禁區規定。
async function blockExternalRequests(page) {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      route.continue();
    } else {
      route.abort();
    }
  });
}

// 收集頁面的未捕捉例外（真正的 JS 錯誤），忽略因刻意封鎖外部請求
// 而產生的資源載入失敗（那是測試隔離造成的預期現象，非程式錯誤）。
function collectPageErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  return errors;
}

// 計算「selector 對應元素的文字色」與「該元素實際合成背景色」的 WCAG 對比度。
// 自成一體、不依賴外部閉包，可直接以 page.evaluate(computeContrastForSelectors, selectors)
// 的方式傳入瀏覽器執行（Playwright 會將函式原始碼字串化後在頁面內重建）。
// 需要逐層往上疊代祖先的 background-color 並依 alpha 合成，因為半透明背景
// （例如 --bg-glass: rgba(0,0,0,0.03)）若只看元素自身背景會得到 transparent，
// 算出的對比度會失真。
function computeContrastForSelectors(selectors) {
  function luminance([r, g, b]) {
    const f = (c) => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrastRatio(rgb1, rgb2) {
    const L1 = luminance(rgb1);
    const L2 = luminance(rgb2);
    const lighter = Math.max(L1, L2);
    const darker = Math.min(L1, L2);
    return (lighter + 0.05) / (darker + 0.05);
  }
  function effectiveBackground(el) {
    const chain = [];
    let cur = el;
    while (cur) {
      chain.push(cur);
      cur = cur.parentElement;
    }
    chain.reverse();
    let result = [255, 255, 255, 1];
    for (const node of chain) {
      const bg = getComputedStyle(node).backgroundColor;
      const m = bg.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
      if (!m) continue;
      const rgba = [
        parseFloat(m[1]),
        parseFloat(m[2]),
        parseFloat(m[3]),
        m[4] !== undefined ? parseFloat(m[4]) : 1,
      ];
      if (rgba[3] === 0) continue;
      result = [
        rgba[0] * rgba[3] + result[0] * (1 - rgba[3]),
        rgba[1] * rgba[3] + result[1] * (1 - rgba[3]),
        rgba[2] * rgba[3] + result[2] * (1 - rgba[3]),
        1,
      ];
    }
    return result;
  }
  function parseRgbString(str) {
    const m = str.match(/(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)/);
    return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])];
  }

  const results = {};
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (!el) {
      results[sel] = null;
      continue;
    }
    const cs = getComputedStyle(el);
    const fg = parseRgbString(cs.color);
    const bg = effectiveBackground(el);
    results[sel] = {
      contrast: contrastRatio(fg, bg),
      color: cs.color,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
    };
  }
  return results;
}

module.exports = { blockExternalRequests, collectPageErrors, computeContrastForSelectors };
