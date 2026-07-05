# HANDOFF — Youtube-combo
更新：2026-07-05／claude

## 目前目標
提供 6 視窗 YouTube 同步播放器靜態網頁，適合多直播同時觀看。

## 狀態
- 已完成：初始功能 + 北歐銀白主題更新（85f0d09，2025-12-31）；功能完整
- 進行中：無 WIP，工作區乾淨
- 驗收現況：未驗證（需瀏覽器開啟確認 YouTube iframe 嵌入正常）

## 下一步（接手的人從這裡開始）
1. 直接用瀏覽器開啟 `index.html` 確認 6 格播放器顯示正常
2. 測試「分享連結」功能是否能正確編解碼 URL 參數
3. 可考慮部署至 GitHub Pages（已有對應設定描述）

## 地雷（別踩）
- YouTube iframe API 有 CSP 限制，本地 file:// 開啟可能有部分功能受限，建議用本地 HTTP server 測試
- localStorage 儲存設定，清除瀏覽器資料會遺失

## 主辦權
單線／待分派
