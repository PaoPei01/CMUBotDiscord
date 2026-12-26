#!/usr/bin/env bash
set -euo pipefail

# One-command setup for @campus-qa/bot on Google Cloud e2-micro Always Free (Ubuntu 22.04/24.04)
# Usage: curl -fsSL https://raw.githubusercontent.com/PaoPei01/CMUBotDiscord/main/scripts/setup-gcp-bot.sh | bash

echo "=== 1. Creating 1.5GB swapfile (protects 1GB RAM e2-micro during pnpm build) ==="
if ! swapon --show | grep -q '/swapfile'; then
  sudo fallocate -l 1536M /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "=== 2. Installing Node.js 22, Git, and PM2 ==="
sudo apt-get update -y
sudo apt-get install -y curl git ca-certificates
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo corepack enable
sudo npm install -g pm2

echo "=== 3. Cloning & building CMUBotDiscord ==="
APP_DIR="$HOME/CMUBotDiscord"
if [ ! -d "$APP_DIR" ]; then
  git clone https://github.com/PaoPei01/CMUBotDiscord.git "$APP_DIR"
else
  git -C "$APP_DIR" pull --ff-only
fi

cd "$APP_DIR"
corepack pnpm install --frozen-lockfile --filter @campus-qa/bot...
corepack pnpm --filter @campus-qa/bot... build

echo ""
echo "=== Next Step: Create $APP_DIR/.env.bot and start PM2 ==="
echo "Run:"
echo "  nano $APP_DIR/.env.bot"
echo "Paste your secrets (DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, etc.), then run:"
echo "  set -a && source $APP_DIR/.env.bot && set +a"
echo "  pm2 start $APP_DIR/apps/bot/dist/src/index.js --name cmu-bot"
echo "  pm2 save && pm2 startup"
