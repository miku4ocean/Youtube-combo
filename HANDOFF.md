# HANDOFF — Youtube-combo
更新：2026-08-16／claude（Opus 4.6）

## 目前目標
提供 6 視窗 YouTube 同步播放器靜態網頁，適合多直播同時觀看。

## 狀態
- 已完成：初始功能 + 北歐銀白主題更新 + theme-color meta 修正 + 分享連結真bug修復 +
  手機/窄螢幕版面真bug修復 + 文字對比度真bug修復；功能完整
- 進行中：無 WIP，工作區乾淨
- 驗收現況：**Playwright 自動化驗收 59 案例（38→59），連跑兩次全綠**——
  涵蓋範圍見下方「自動化驗收範圍」；**真實 YouTube 播放本身仍需人工確認**（測試全程封鎖對外連線）。

## 已修 bug（本輪 2026-08-16，擬真品質驗收發現）
1. **分享連結刻意留空的格子，開啟時舊 localStorage 資料會復活**（`app.js checkUrlParams()`）：
   原本 `if (urls[i]) this.videoUrls[i] = urls[i]` 對「網址段落存在但是空字串」的欄位會整段跳過，
   導致裝置上舊的已存設定沒被覆蓋掉。情境：使用者原本設定並套用了 6 格影片，之後只想分享
   1 支給朋友、清空其餘 5 格後產生連結 `?videos=<id>,,,,,`；在同一瀏覽器（或曾經用過本站的
   裝置）打開這個連結時，畫面會變成「新 1 支 + 舊 5 支復活」而不是連結實際指定的「只有 1
   支、其餘全空」。修法：只要欄位在網址中有出現（即使是空字串）就一律覆蓋
   `this.videoUrls[i] = urls[i] || ''`。回歸測試：`tests/share-link-extra.spec.js`。
2. **窄螢幕（≤768px）6 格被壓成看不清楚的細條**（`styles.css` 手機斷點）：
   原本用「塞滿單一螢幕高度、不捲動」的 video-wall 排法套用到窄螢幕直向的 1 欄 x 6 列，
   實測 375px 手機每格僅約 99.5px 高（寬高比 3.73:1）、768px 邊界更慘僅約 159px 高
   （寬高比 4.81:1），完全不是 16:9、也看不清楚影片內容。修法：≤768px 斷點改為格子維持
   `aspect-ratio: 16/9`、grid 依內容自然增高、容器允許直向捲動（桌機/平板橫向維持原本
   塞滿視窗不捲動的 video-wall 設計，屬刻意取捨非 bug）。回歸測試：`tests/layout.spec.js`。
3. **兩處讀取文字對比度未達 WCAG AA 4.5:1**（`styles.css` `--text-muted` 用於可讀文字）：
   `.empty-text`（空白格「點擊設定影片 N」提示）實測僅 2.07:1；`.tip`（設定面板底部提示）
   實測僅 1.94:1；皆遠低於 WCAG AA 一般文字門檻。修法：這兩處改用 `--text-secondary`
   （實測 8.18:1 / ≈7.6:1）。`--text-muted` 變數本身保留給非文字用途（如空狀態 icon）。
   回歸測試：`tests/theme.spec.js`。

舊有已修 bug：
- `<meta name="theme-color">` 從暗色 `#0f0f23` 修正為北歐銀白 `#f8f9fa`（與 CSS `--bg-primary` 一致）

## 自動化驗收範圍（tests/，`npm test` 執行，@playwright/test 為 devDependency，不影響正式站零依賴）
- `tests/render.spec.js`（5 案例）：首頁渲染 6 格、無 console 例外、設定面板開關、iframe src 組裝、放大播放器 iframe src、北歐銀白主題 CSS 變數。
- `tests/share-link.spec.js`（13 案例）：分享連結編解碼 round-trip 11 組情境 + 全無效時錯誤提示 + 畸形 %編碼 + 偽造敏感字元防禦。
- `tests/share-link-extra.spec.js`（8 案例，新增）：分享連結網址結構（只填1格/6格全填）、極長 URL（100字元×6格）、全中文分享情境、真bug回歸（舊 localStorage 復活、部分連結不覆蓋非涵蓋欄位）、完整複製→貼上→開啟 round-trip（跨瀏覽器 context）。
- `tests/layout.spec.js`（9 案例，新增）：375/768/1440 三尺寸水平捲軸檢查、桌面 video-wall 填滿不捲動、窄螢幕 16:9 + 可直向捲動、只填1格時空格版面不跑版、平板橫向斷點。
- `tests/flow.spec.js`（1 案例，新增）：完整端到端流程——開首頁→第1格輸入套用→6格皆輸入套用→分享→開啟分享連結→逐格驗證 iframe src 組裝格式。
- `tests/theme.spec.js`（4 案例，新增）：CSS 變數色階正確性、確認無深色模式（單一亮色主題現況記錄）、WCAG AA 對比度全面掃描（8 個關鍵文字元素）、對比度修復回歸鎖定。
- `tests/keyboard.spec.js`（5 案例）：ESC 關閉設定面板、ESC 關閉放大覆蓋層、ESC 優先序（放大＞設定）、M 鍵靜音切換、M 鍵在輸入框內不觸發。
- `tests/settings.spec.js`（5 案例）：填入→套用→網格渲染、localStorage 持久化→重載恢復、清空全部、單格清空、面板點背景關閉。
- `tests/ui.spec.js`（10 案例）：靜音按鈕 iframe mute 參數、放大按鈕開關、放大背景關閉、空白格點擊開設定、套用 toast、清空 toast、RWD 3欄/1欄/2欄、影片格編號。
- 全程用 `page.route` 封鎖所有非 127.0.0.1 的外部請求（含 youtube.com、Google Fonts），iframe 是否真的能播放未經驗證。
- `tests/helpers.js` 新增 `computeContrastForSelectors()`：在瀏覽器內逐層疊代祖先 `background-color`
  做 alpha 合成算出實際背景色，再算 WCAG 對比度（單看元素自身 background-color 常是
  transparent，直接算會失真，踩過一次才知道要這樣寫）。

## 下一步（接手的人從這裡開始）
1. 有網路環境時用瀏覽器實際開啟 `index.html`，人工確認 YouTube iframe 真的能播放
2. 部署至 GitHub Pages（需使用者操作 `git push`）

## 地雷（別踩）
- YouTube iframe API 有 CSP 限制，本地 file:// 開啟可能有部分功能受限，建議用本地 HTTP server 測試
- localStorage 儲存設定，清除瀏覽器資料會遺失
- 量測文字對比度時不要只看元素自身 `background-color`（很多是 transparent 或半透明
  `rgba(0,0,0,0.03)` 疊在別的背景上），要沿 DOM 往上疊代祖先背景做 alpha 合成，
  否則會算出錯誤結論（本輪踩過，見 `tests/helpers.js` 的 `computeContrastForSelectors`）
- 桌機/平板橫向的 video-wall「塞滿螢幕不捲動」排法是刻意設計（適合多直播同時觀看），
  不要為了追求每格 16:9 而整個拿掉——只有窄螢幕直向（≤768px）因為會把格子壓成看不清楚
  的細條才需要改成可捲動 + 16:9，其餘尺寸維持原設計

## 主辦權
單線／待分派

## 部署（Cloudflare Pages，2026-10-08 準備）
- 指令：`bash scripts/deploy.sh`（rsync 到 `.deploy/` 再 `wrangler pages deploy`，專案名 `youtube-combo-miku`）
- 預定網址：https://youtube-combo-miku.pages.dev
- `_headers` 內含 CSP（frame-src 僅允許 youtube-nocookie.com／youtube.com）、nosniff、Referrer-Policy、Permissions-Policy、X-Frame-Options。
- 嵌入一律走 `youtube-nocookie.com`；字型改系統字型（不再連 Google Fonts）；無任何 API 金鑰。
