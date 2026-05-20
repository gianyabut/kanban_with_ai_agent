#!/usr/bin/env sh
set -e
cd "$(dirname "$0")/.."
docker compose up --build -d
echo "App running at http://localhost:8000"
echo "Health check: http://localhost:8000/api/health"
