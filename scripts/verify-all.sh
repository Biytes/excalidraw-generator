#!/bin/bash
# E2E 验证 wrapper — 转发到 Node 脚本
cd "$(dirname "$0")/.." || exit 1
node scripts/verify-all.js "$@"
