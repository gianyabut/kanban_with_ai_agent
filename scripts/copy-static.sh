#!/usr/bin/env sh
set -e
cd "$(dirname "$0")/.."
cd frontend && npm run build
rm -rf ../backend/static/*
cp -r out/* ../backend/static/
echo "Copied frontend/out to backend/static"
