#!/usr/bin/env bash
# Youtube-combo -> Cloudflare Pages 部署腳本（專案：youtube-combo-miku）
# 前置：npx wrangler login（一次性）。用法：bash scripts/deploy.sh
# 先把站台檔案同步到 .deploy/（已在 .gitignore），再部署該目錄。
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> 同步站台檔案到 .deploy/ ..."
rsync -a --delete \
  --exclude='.git' --exclude='.github' --exclude='.claude' --exclude='node_modules' \
  --exclude='tests' --exclude='test.mjs' --exclude='docs' --exclude='mockup' \
  --exclude='scripts' --exclude='*.md' --exclude='wrangler.toml' --exclude='.env*' \
  --exclude='.DS_Store' --exclude='.gitignore' --exclude='.deploy' \
  --exclude='package.json' --exclude='package-lock.json' --exclude='playwright.config.js' \
  --exclude='playwright-report' --exclude='test-results' --exclude='screenshot.png' \
  --exclude='.wrangler' --exclude='.dev.vars*' --exclude='wrangler.jsonc' --exclude='wrangler.json' \
  ./ .deploy/

# 守門：.deploy 不得含隱藏檔／敏感或開發用檔案
echo "==> 守門檢查 .deploy ..."
HIDDEN=$(find .deploy -name '.*' ! -name '.' ! -path '.deploy' -print)
BAD=$(find .deploy \( -name '*.sqlite' -o -name '*.env' -o -name 'package.json' -o -name '*.md' -o -name 'node_modules' -o -name 'tests' \) -print)
if [ -n "$HIDDEN$BAD" ]; then
  echo "!! .deploy 含不該公開的檔案，中止部署："
  printf '%s\n' "$HIDDEN" "$BAD" | sed '/^$/d'
  exit 1
fi
if [ "${DRY_RUN:-}" = "1" ]; then echo "DRY_RUN=1：守門通過，不部署。"; exit 0; fi

echo "==> 部署 .deploy/ 到 Cloudflare Pages（專案：youtube-combo-miku）..."
npx wrangler pages deploy .deploy --project-name youtube-combo-miku --branch main
echo "==> 完成。預定網址：https://youtube-combo-miku.pages.dev"
