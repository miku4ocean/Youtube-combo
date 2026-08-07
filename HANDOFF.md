# HANDOFF — Youtube-combo
更新：2026-08-07／claude（Opus 4.6）

## 目前目標
提供 6 視窗 YouTube 同步播放器靜態網頁，適合多直播同時觀看。

## 狀態
- 已完成：初始功能 + 北歐銀白主題更新 + theme-color meta 修正；功能完整
- 進行中：無 WIP，工作區乾淨
- 驗收現況：**Playwright 自動化驗收 38 案例，連跑兩次全綠**——
  涵蓋範圍見下方「自動化驗收範圍」；**真實 YouTube 播放本身仍需人工確認**（測試全程封鎖對外連線）。

## 已修 bug
- `<meta name="theme-color">` 從暗色 `#0f0f23` 修正為北歐銀白 `#f8f9fa`（與 CSS `--bg-primary` 一致）

## 自動化驗收範圍（tests/，`npm test` 執行，@playwright/test 為 devDependency，不影響正式站零依賴）
- `tests/render.spec.js`（5 案例）：首頁渲染 6 格、無 console 例外、設定面板開關、iframe src 組裝、放大播放器 iframe src、北歐銀白主題 CSS 變數。
- `tests/share-link.spec.js`（13 案例）：分享連結編解碼 round-trip 11 組情境 + 全無效時錯誤提示 + 畸形 %編碼 + 偽造敏感字元防禦。
- `tests/keyboard.spec.js`（5 案例）：ESC 關閉設定面板、ESC 關閉放大覆蓋層、ESC 優先序（放大＞設定）、M 鍵靜音切換、M 鍵在輸入框內不觸發。
- `tests/settings.spec.js`（5 案例）：填入→套用→網格渲染、localStorage 持久化→重載恢復、清空全部、單格清空、面板點背景關閉。
- `tests/ui.spec.js`（10 案例）：靜音按鈕 iframe mute 參數、放大按鈕開關、放大背景關閉、空白格點擊開設定、套用 toast、清空 toast、RWD 3欄/1欄/2欄、影片格編號。
- 全程用 `page.route` 封鎖所有非 127.0.0.1 的外部請求（含 youtube.com、Google Fonts），iframe 是否真的能播放未經驗證。

## 下一步（接手的人從這裡開始）
1. 有網路環境時用瀏覽器實際開啟 `index.html`，人工確認 YouTube iframe 真的能播放
2. 部署至 GitHub Pages（需使用者操作 `git push`）

## 地雷（別踩）
- YouTube iframe API 有 CSP 限制，本地 file:// 開啟可能有部分功能受限，建議用本地 HTTP server 測試
- localStorage 儲存設定，清除瀏覽器資料會遺失

## 主辦權
單線／待分派
