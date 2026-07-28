# Youtube-combo — 專案進度報告

> 本檔依 Galley 交付規格產出，內容基於實際讀取的 `HANDOFF.md`、`AGENTS.md`、`CLAUDE.md`、`README.md`、`index.html`、`app.js`、`styles.css` 與 git 歷史整理。查無依據處一律標示「未確認」，不臆造。

---

## A. 專案名稱
Youtube-combo（README 標題：YouTube Combo - 多視窗播放器）

## B. 專案路徑
`/Users/leonalin/Code/Youtube-combo`

## C. 專案簡介
一個純前端、零依賴的靜態網頁工具，在單一頁面上以 3×2 網格同時嵌入 6 個 YouTube 影片／直播的 iframe，讓使用者可以同時觀看多路直播畫面（README 形容為「類似多監視器畫面」）。無帳號系統、無後端、無資料庫，設定透過瀏覽器 `localStorage` 保存，並可用 URL 查詢參數分享整組播放組合。

## D. 專案開發目的
依 `HANDOFF.md`「目前目標」：**提供 6 視窗 YouTube 同步播放器靜態網頁，適合多直播同時觀看。**

## E. 解決使用者痛點
- 想同時關注多個 YouTube 直播（例如多場賽事、多路監控、多個活動轉播）時，過去只能開多個瀏覽器分頁手動排版、逐一調整音量，切換分頁很不方便。
- 想把自己組好的「一組直播清單」分享給別人時，過去沒有簡單方式——本工具用網址參數就能做到，對方點連結就看到同一組畫面，不需要註冊或登入。
- （以上為依專案功能反推的痛點推論，README／HANDOFF 未明文寫出「目標使用情境」的敘述，屬合理推論而非逐字引用。）

## F. 專案功能細項介紹
依 `README.md` 與 `app.js` 實讀整理：
- 6 影片同步播放，3×2 網格佈局（`video-grid` + `video-cell`）
- 響應式設計（RWD）：桌面 >1024px 為 3×2；平板 768–1024px 為 2×3；手機直立 <768px 改為 1×6 垂直捲動（README 對照表）
- 支援 4 種 YouTube 網址格式解析＋純 11 碼 Video ID：`watch?v=`、`youtu.be/`、`embed/`、`live/`（`extractVideoId()`，`app.js:75-88`）
- 設定面板（`settings-overlay`）：6 組網址輸入框、逐格清空、清空全部、套用設定
- 分享連結：把 6 組 videoId 編碼進 `?videos=id1,id2,...` 查詢字串並複製到剪貼簿（`shareSettings()`，`app.js:251-271`），對方開啟時 `checkUrlParams()` 自動解碼並寫回 `localStorage`（`app.js:234-249`）
- 放大單一影片：點擊格子右上角「⤢」進入 `expanded-overlay` 全幅播放（`expandVideo()`）
- 一鍵全部靜音／取消靜音，即時改寫所有 iframe 的 `mute` 參數（`toggleMuteAll()`）
- 全螢幕模式（Fullscreen API）
- 快捷鍵：`F` 全螢幕、`M` 靜音、`ESC` 關閉設定面板／放大檢視（`handleKeydown()`）
- 設定自動儲存於 `localStorage`（key：`youtubeComboUrls`），下次開啟頁面自動載入
- Toast 通知（成功／錯誤／資訊三種樣式，`showToast()`）
- 空影片格顯示佔位圖示與提示文字，點擊可直接開啟設定面板

## G. 專案規格及 RPD

**技術棧**
- 純前端：HTML + CSS（Flexbox/Grid/CSS Variables/Glassmorphism，北歐銀白主題）+ Vanilla JavaScript（單一 `class YouTubeCombo`，無框架）
- 外部字體：Google Fonts CDN（Inter + Noto Sans TC，`index.html` `<link>` 引入，非自包含依賴）
- 無 `package.json`、無建置工具、無 npm 依賴（`AGENTS.md` 明文列為專案禁區：不要引入 npm 依賴）

**埠 / 執行方式**
- 無伺服器埠號。本地執行：直接以瀏覽器開啟 `index.html`
- `HANDOFF.md` 提醒：`file://` 本地開啟可能受 YouTube iframe API 的 CSP 限制影響部分功能，建議改用本地 HTTP server 測試（未確認具體受限功能項目）
- 線上部署：GitHub Pages（README 提供連結 `https://miku4ocean.github.io/Youtube-combo/`；git remote 確認為 `github.com/miku4ocean/Youtube-combo.git`，實際部署狀態未確認）

**指令**
- 無 build / test / lint 指令（無 `package.json`）
- 本地：`open index.html`（macOS）或 `start index.html`（Windows）

**資料流**
1. 使用者於設定面板輸入最多 6 組 YouTube 網址／ID → `extractVideoId()` 解析
2. 套用設定 → `renderVideoGrid()` 依解析結果渲染 iframe，並寫入 `localStorage["youtubeComboUrls"]`
3. 頁面載入時優先讀取網址 `?videos=` 參數（`checkUrlParams()`），若無則讀 `localStorage`（`loadSettings()`）
4. 分享連結：目前 `videoUrls` → 編碼為 `?videos=id1,id2,...` → 複製到剪貼簿（Clipboard API）
5. 播放本體：iframe `src` 指向 `https://www.youtube.com/embed/{videoId}`，一切播放邏輯與資料交給 YouTube 官方 iframe，本工具不代管、不轉存任何影片內容

**架構分層**（詳見 `docs/architecture.*`）
① UI 層 → ② 應用邏輯層（app.js）→ ③ 瀏覽器 API 層（Fullscreen／Clipboard／URLSearchParams）→ ④ 本機持久化（localStorage）→ ⑤ 外部依賴（YouTube iframe、Google Fonts CDN）。無 Worker、無資料庫、無後端 API 層——此為誠實反映真實架構後精簡的五層，並非硬套範式。

## H. 目前已完成項目
依 `HANDOFF.md`「狀態」與 git 歷史（3 個 commit：`df51275` 初始建置 → `85f0d09` 北歐銀白主題更新 → `5e02b3d` 補上 HANDOFF/AGENTS/CLAUDE 專案骨架文件）：
- 初始功能開發完成（6 格網格播放、設定面板、分享連結、快捷鍵、全螢幕、靜音、放大檢視）
- 北歐銀白主題視覺更新（commit `85f0d09`，2025-12-31）
- README 內容完整，含使用說明、RWD 對照表、快捷鍵表、支援網址格式列表
- 專案治理文件齊備：`HANDOFF.md`、`AGENTS.md`、`CLAUDE.md`（2026-07-05 建立）
- HANDOFF 標註「功能完整」，工作區目前乾淨、無 WIP

## I. 尚待完成項目
依 `HANDOFF.md`「下一步」與「地雷」章節：
- **功能驗收未完成**：HANDOFF 明確標註「驗收現況：未驗證」——尚未實際用瀏覽器開啟確認 6 格播放器顯示是否正常、YouTube iframe 嵌入是否正常
- **分享連結功能未測試**：`shareSettings()` / `checkUrlParams()` 的 URL 參數編解碼正確性尚未驗證
- **GitHub Pages 部署狀態未確認**：README 已附連結、git remote 已設定，但是否為當前程式碼的最新部署版本未確認
- **CSP 限制範圍未查明**：HANDOFF 提及 `file://` 本地開啟可能因 CSP 限制部分功能，但具體是哪些功能受影響（例如 `enablejsapi` 相關的程式化控制）未實測記錄
- **主辦權未分派**：HANDOFF「主辦權」欄位標示「單線／待分派」

## J. 系統優化或增加功能建議
以下為依實讀程式碼推導之建議，非既有規劃，供後續參考：
- 影片格數目前寫死為 6（`this.videoCount = 6`），可考慮開放使用者自訂格數（如 4／6／9 格），提升彈性
- 分享連結目前只編碼 videoId，不含靜音狀態、版面配置等其他設定，分享後對方拿到的體驗可能與原始畫面有落差
- `extractVideoId()` 解析失敗時僅呈現空白格與「點擊設定影片 N」提示，未告知使用者「網址格式不支援」的具體原因，可加強錯誤訊息的可辨識度
- 目前無任何自動化測試（無 `package.json`，也未見測試檔案），核心邏輯如 `extractVideoId()` 的 4 種網址格式解析建議補上基本單元測試，避免未來改動時 regress
- `localStorage` 為唯一持久化管道，清除瀏覽器資料即遺失所有設定（HANDOFF 已知地雷），可考慮增加「匯出/匯入設定 JSON」功能作為備援
- 全部靜音為單一開關，無法針對單一格子個別靜音/調音量，若使用情境是同時看多場直播並想單獨聽其中一路聲音，目前需靠「放大檢視」單片處理
- 未見深色/淺色主題切換機制（目前固定為北歐銀白主題），可視需求加入
- 可考慮加入影片格拖曳排序功能，方便使用者重新排列 6 路畫面的優先順序

---

## 附錄：交付包產出清單
本次依 Galley 交付規格另外產出以下檔案，供架構視覺化與頁面線框稿參考：
- `docs/architecture.html` / `docs/architecture.svg` / `docs/architecture.mmd`
- `mockup/front-grid.html`、`mockup/front-settings.html`、`mockup/front-expanded.html`、`mockup/index.html`
