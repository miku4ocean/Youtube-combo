// @ts-check
const { defineConfig, devices } = require('@playwright/test');

const PORT = 48793; // 避開常見埠號，降低與其他無關程序衝突機率

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: {
    // 零依賴本機靜態伺服器：用 Python 內建 http.server 起站（避免引入 npm 依賴）。
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 20000,
  },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://127.0.0.1:${PORT}`,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
