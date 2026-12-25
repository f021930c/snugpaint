#!/usr/bin/env bash
set -euo pipefail
cd /root/backend
export PYTHONPATH=/root/backend
export ADMIN_PASSWORD="${ADMIN_PASSWORD:-colouring-admin}"
exec /root/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8080
