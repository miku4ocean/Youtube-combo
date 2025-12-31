# YouTube Combo - 多視窗播放器

🎬 同時觀看 6 個 YouTube 直播或影片的網頁應用程式

[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live-brightgreen)](https://miku4ocean.github.io/Youtube-combo/)

## ✨ 功能特色

- **6 影片同步播放** - 3x2 網格佈局，類似多監視器畫面
- **響應式設計 (RWD)** - 支援桌面、平板、手機等各種裝置
- **全螢幕模式** - 支援瀏覽器全螢幕播放
- **設定儲存** - 自動儲存影片網址到 localStorage
- **分享連結** - 可分享當前的影片組合給他人
- **放大單一影片** - 點擊可放大觀看單一影片
- **一鍵全靜音** - 快速靜音/取消靜音所有影片
- **快捷鍵支援** - F 全螢幕、M 靜音、ESC 關閉面板

## 📱 RWD 響應式設計

| 裝置 | 佈局 |
|------|------|
| 桌面 (>1024px) | 3x2 網格 |
| 平板 (768-1024px) | 2x3 網格 |
| 手機橫向 | 3x2 網格 |
| 手機直立 (<768px) | 1x6 垂直滾動 |

## 🚀 使用方式

### 線上使用
直接訪問 [GitHub Pages 網站](https://miku4ocean.github.io/Youtube-combo/)

### 本地使用
1. Clone 此專案
2. 以瀏覽器開啟 `index.html`

```bash
git clone https://github.com/miku4ocean/Youtube-combo.git
cd Youtube-combo
open index.html  # macOS
# 或
start index.html # Windows
```

## 🔗 支援的 YouTube 網址格式

- `https://www.youtube.com/watch?v=VIDEO_ID`
- `https://youtu.be/VIDEO_ID`
- `https://www.youtube.com/embed/VIDEO_ID`
- `https://www.youtube.com/live/VIDEO_ID`
- 直接輸入 Video ID

## ⌨️ 快捷鍵

| 按鍵 | 功能 |
|------|------|
| `F` | 切換全螢幕模式 |
| `M` | 切換靜音 |
| `ESC` | 關閉設定面板/放大視窗 |

## 🛠️ 技術架構

- **純前端靜態網頁** - HTML + CSS + JavaScript (Vanilla)
- **無需後端** - 可直接部署於 GitHub Pages
- **現代 CSS** - CSS Variables、Flexbox、Grid、Glassmorphism
- **響應式設計** - 完整支援各種螢幕尺寸
- **localStorage** - 本地儲存使用者設定

## 📦 專案結構

```
Youtube-combo/
├── index.html     # 主頁面
├── styles.css     # 樣式表
├── app.js         # 應用程式邏輯
└── README.md      # 說明文件
```

## 📄 License

MIT License

## 🤝 貢獻

歡迎提交 Issue 和 Pull Request！
