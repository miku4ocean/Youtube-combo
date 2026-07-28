# HANDOFF — Youtube-combo
更新：2026-07-28／claude

## 目前目標
提供 6 視窗 YouTube 同步播放器靜態網頁，適合多直播同時觀看。

## 狀態
- 已完成：初始功能 + 北歐銀白主題更新（85f0d09，2025-12-31）；功能完整
- 進行中：無 WIP，工作區乾淨
- 驗收現況：**已用 Playwright 自動化驗收（tests/，18 案例，連跑兩次全綠）**——
  涵蓋範圍見下方「自動化驗收範圍」；**真實 YouTube 播放本身仍需人工在有網路環境用瀏覽器開啟確認**（自動化測試全程封鎖對外連線，未打過真的 youtube.com）。

## 自動化驗收範圍（tests/，`npm test` 執行，@playwright/test 為 devDependency，不影響正式站零依賴）
- `tests/render.spec.js`：首頁渲染 6 格、無 console 例外、設定面板開關、iframe 依 videoId 正確建立且 src 參數組裝正確（`.../embed/{id}?autoplay=1&mute=1&enablejsapi=1&rel=0`）、放大播放器 iframe src、北歐銀白主題關鍵 CSS 變數（--bg-primary/--bg-secondary/--bg-tertiary）存在。全程用 `page.route` 封鎖所有非 127.0.0.1 的外部請求（含 youtube.com、Google Fonts），因此 iframe 是否真的能播放未經驗證，只驗證元素與 src 組裝正確。
- `tests/share-link.spec.js`：分享連結編解碼 round-trip，11 組情境（含中文標題、特殊字元 `&#%`、超長 5000 字亂碼、多影片混合格式、畸形 %編碼防禦性測試）。**重要實作事實**：`shareSettings()` 不是整包編碼原始文字，而是先用 `extractVideoId()` 解析出 11 碼 videoId 才放進 `?videos=`；非合法 YouTube 網址（如中文標題）解析失敗會變成空字串——這是設計上的行為，不是 bug，round-trip 測試已以此為基準。另外驗證了畸形 %編碼（如 `%E0%A4%A`）不會讓頁面丟未捕捉例外，app.js 的 `checkUrlParams()` 內部 try/catch 已接住。

## 下一步（接手的人從這裡開始）
1. 有網路環境時用瀏覽器實際開啟 `index.html` 或跑起的 http server，人工確認 YouTube iframe 真的能播放（自動化測試因禁止連外部網站而跳過這塊）
2. 可考慮部署至 GitHub Pages（已有對應設定描述）

## 地雷（別踩）
- YouTube iframe API 有 CSP 限制，本地 file:// 開啟可能有部分功能受限，建議用本地 HTTP server 測試
- localStorage 儲存設定，清除瀏覽器資料會遺失

## 主辦權
單線／待分派
