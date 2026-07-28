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

module.exports = { blockExternalRequests, collectPageErrors };
