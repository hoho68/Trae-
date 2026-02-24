#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/data/skills-platform}"
SKIP_INSTALL="${SKIP_INSTALL:-0}"

cd "$APP_DIR"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "not_a_git_repo:$APP_DIR"
  exit 2
fi

systemctl stop feishu-ws-bot || true

git pull --ff-only

if [ "$SKIP_INSTALL" != "1" ]; then
  npm install
fi

npm run build

systemctl start feishu-ws-bot
systemctl restart skills-server skills-server-canary

systemctl is-active feishu-ws-bot
systemctl is-active skills-server
systemctl is-active skills-server-canary

