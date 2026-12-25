#!/usr/bin/env bash
set -euo pipefail

# Easy minimal patch release script: 0.0.1 -> 0.0.2 -> 0.0.3
# Usage: ./release.sh "Short description of update"

MSG="${1:-Maintenance update}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

CURRENT="$(cat VERSION | tr -d '[:space:]')"
IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT"
NEXT="${MAJOR}.${MINOR}.$((PATCH + 1))"

echo "==> Bumping SnugPaint version: ${CURRENT} -> ${NEXT}"
echo "$NEXT" > VERSION

node -e "
const fs = require('fs');
const p = JSON.parse(fs.readFileSync('frontend/package.json', 'utf8'));
p.version = '${NEXT}';
fs.writeFileSync('frontend/package.json', JSON.stringify(p, null, 2) + '\n');
"

echo "==> Running frontend unit tests & production build..."
(cd frontend && npm test && npm run build)

echo "==> Running backend pytest..."
(cd backend && PYTHONPATH="$ROOT_DIR/backend" "$ROOT_DIR/backend/.venv/bin/pytest" -q)

echo "==> Committing & tagging v${NEXT}..."
git add -A
git commit -m "release: v${NEXT} — ${MSG}"
git tag -a "v${NEXT}" -m "SnugPaint v${NEXT} — ${MSG}"

if git remote get-url origin >/dev/null 2>&1; then
  echo "==> Pushing main and tag v${NEXT} to GitHub..."
  git push origin main --follow-tags
else
  echo "==> No git remote 'origin' configured yet. Tag v${NEXT} created locally."
fi

echo "==> Done! SnugPaint v${NEXT} is ready."
