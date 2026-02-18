#!/bin/bash

# GitHub 推送脚本

TOKEN="$1"

if [ -z "$TOKEN" ]; then
  echo "使用方法: ./push-to-github.sh YOUR_GITHUB_TOKEN"
  echo ""
  echo "如何获取 GitHub Token:"
  echo "1. 打开 https://github.com/settings/tokens"
  echo "2. 点击 'Generate new token' -> 'Generate new token (classic)'"
  echo "3. 选择 'repo' 权限"
  echo "4. 生成并复制 token"
  exit 1
fi

echo "正在设置 GitHub 远程..."
git remote set-url origin https://${TOKEN}@github.com/hoho68/Trae-.git

echo "正在推送代码到 GitHub..."
git push -u origin main

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ 推送成功！"
  echo "你可以在这里查看: https://github.com/hoho68/Trae-"
else
  echo ""
  echo "❌ 推送失败，请检查 token 是否正确"
  exit 1
fi
