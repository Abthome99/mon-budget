#!/usr/bin/env bash
# =====================================================================
# Wrapper : crée le compte admin initial avec mot de passe généré.
# Usage : bash scripts/create-admin.sh [--force]
#   --force  régénère le mot de passe même si le compte existe déjà
# Idempotent : sans --force, ne fait rien si un compte admin existe.
# =====================================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND_DIR="$APP_DIR/backend"

cd "$BACKEND_DIR"
if [ ! -f .env ]; then
  echo "ERREUR : backend/.env introuvable — lancez d'abord le déploiement (deploy-native.sh ou docker compose)." >&2
  exit 1
fi

# Charge DATABASE_URL etc. sans casser les valeurs entre guillemets.
set -a; source .env; set +a

if [ "${1:-}" = "--force" ]; then export ADMIN_FORCE=1; fi

if ! command -v npx >/dev/null 2>&1; then
  echo "ERREUR : npx introuvable — installez Node.js >= 20 (cf. deploy-native.sh)." >&2
  exit 1
fi

npx ts-node "$BACKEND_DIR/scripts/create-admin.ts"

# Seed des catégories par défaut pour TOUS les comptes existants (idempotent).
npx prisma db seed --silent 2>/dev/null || echo "(Seed catégories ignoré — non bloquant.)"
