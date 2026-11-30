#!/bin/bash
# Neska Chats deploy: only touches chats/. Usage: ./chats/deploy.sh "msg" (run from repo root with github credentials)
set -e
cd "$(dirname "$0")/.."
./chats/build.sh
git add chats
git -c user.name=shinesdags-bot -c user.email=338882197+shinesdags-bot@users.noreply.github.com commit -q -m "$1"
git pull -q --rebase origin main
git push -q origin main
echo "deployed $(git log --oneline -1)"
