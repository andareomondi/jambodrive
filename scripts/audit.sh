#!/usr/bin/env bash
# Repeatable audit for the Cosmara frontend and backend.
# Usage: scripts/audit.sh [path-to-cosmara-backend]
# Needs: Postgres running, backend venv at $VENV (default /home/claude/venv-api).
set -u
FRONT="$(cd "$(dirname "$0")/.." && pwd)"
BACK="${1:-/home/claude/cosmara-backend}"
VENV="${VENV:-/home/claude/venv-api}"
fail=0

step() { printf '\n== %s\n' "$1"; }
run() { if "$@"; then echo "OK"; else echo "FAILED: $*"; fail=1; fi; }

step "backend: django check"
(cd "$BACK" && DJANGO_SECRET_KEY=test DJANGO_DEBUG=1 DB_NAME=cosmara_dev DB_USER=postgres \
  DB_PASSWORD=postgres DB_HOST=localhost DB_PORT=5432 run "$VENV/bin/python" manage.py check)

step "backend: missing migrations"
(cd "$BACK" && DJANGO_SECRET_KEY=test DJANGO_DEBUG=1 DB_NAME=cosmara_dev DB_USER=postgres \
  DB_PASSWORD=postgres DB_HOST=localhost DB_PORT=5432 run "$VENV/bin/python" manage.py makemigrations --check --dry-run)

step "backend: ruff"
(cd "$BACK" && run "$VENV/bin/ruff" check .)

step "backend: pytest"
(cd "$BACK" && DJANGO_SECRET_KEY=test DJANGO_DEBUG=1 DB_NAME=cosmara_dev DB_USER=postgres \
  DB_PASSWORD=postgres DB_HOST=localhost DB_PORT=5432 run "$VENV/bin/pytest" -p no:warnings -q)

step "frontend: tsc"
(cd "$FRONT" && run npx tsc --noEmit)

step "frontend: vitest"
(cd "$FRONT" && run npx vitest run --reporter=dot)

step "frontend: eslint error count (known baseline in docs/KNOWN-ISSUES.md)"
(cd "$FRONT" && n=$(npx eslint . 2>/dev/null | grep -c " error "); echo "errors: $n")

step "frontend: npm audit (prod)"
(cd "$FRONT" && npm audit --omit=dev 2>&1 | tail -1)

step "stale Supabase references"
grep -rn -i "supabase" "$FRONT/app" "$FRONT/lib" "$FRONT/components" "$FRONT/hooks" "$FRONT/docs" 2>/dev/null \
  | grep -v "backend-architecture" || echo "none outside known list"

echo
if [ "$fail" -eq 0 ]; then echo "AUDIT PASSED"; else echo "AUDIT HAS FAILURES"; fi
exit "$fail"
