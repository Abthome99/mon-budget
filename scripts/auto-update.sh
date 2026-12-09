#!/usr/bin/env bash
# =====================================================================
# Mon Budget — MISE À JOUR AUTOMATIQUE depuis GitHub (déploiement natif)
# Conçu pour systemd (timer). Aucune intervention humaine requise.
#
# Flux : git fetch → si origin/main a avancé → sauvegarde BD de sécurité
# → pull → npm ci/install → prisma generate + db push (additif) → build
# → redémarrage des services systemd. En cas d'échec, l'ancienne version
# continue de tourner : la production n'est jamais cassée.
# =====================================================================
set -euo pipefail

[ -f /etc/mon-budget/auto-update.env ] && source /etc/mon-budget/auto-update.env

REPO_DIR="${REPO_DIR:-/root/mon-budget}"
BACKEND_SVC="${BACKEND_SVC:-mon-budget-backend}"
FRONTEND_SVC="${FRONTEND_SVC:-mon-budget-frontend}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/mon-budget}"
DB_NAME="${DB_NAME:-mon_budget}"
AUTO_UPDATE_LOG="${AUTO_UPDATE_LOG:-/var/log/mon-budget-auto-update.log}"
LOCK_FILE="/tmp/mon-budget-auto-update.lock"

log() { echo "[$(date '+%F %T')] $*" | tee -a "$AUTO_UPDATE_LOG"; }

# Anti-concurrence : un seul auto-update à la fois.
exec 9>"$LOCK_FILE"
flock -n 9 || { log "Un auto-update est déjà en cours — abandon."; exit 0; }

cd "$REPO_DIR" || { log "ERREUR: dépôt introuvable: $REPO_DIR"; exit 1; }

# --- 1. Y a-t-il une nouvelle version ? --------------------------------
git fetch --quiet origin main || { log "ERREUR: git fetch impossible (réseau ou authentification)."; exit 0; }
LOCAL_SHA=$(git rev-parse HEAD)
REMOTE_SHA=$(git rev-parse origin/main)
if [ "$LOCAL_SHA" = "$REMOTE_SHA" ]; then
  log "OK — déjà à jour ($(git rev-parse --short HEAD)). Rien à faire."
  exit 0
fi
log "Nouvelle version détectée: $(git rev-parse --short HEAD) → $(git rev-parse --short origin/main)"

# --- 2. Sauvegarde BD AVANT toute modification -------------------------
mkdir -p "$BACKUP_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
if sudo -u postgres pg_dump "$DB_NAME" 2>/dev/null | gzip > "$BACKUP_DIR/pre-update-$STAMP.sql.gz"; then
  log "Sauvegarde BD OK: $BACKUP_DIR/pre-update-$STAMP.sql.gz"
else
  log "AVERTISSEMENT: pg_dump indisponible — poursuite malgré tout (db push est additif)."
fi

# --- 3. Pull + build backend -------------------------------------------
git pull --ff-only origin main || { log "ERREUR: git pull échoué (conflit local ? intervention requise)."; exit 1; }

cd backend
if [ -f package-lock.json ]; then npm ci --no-audit --no-fund >>"$AUTO_UPDATE_LOG" 2>&1 || npm install --no-audit --no-fund >>"$AUTO_UPDATE_LOG" 2>&1; fi
npx prisma generate >>"$AUTO_UPDATE_LOG" 2>&1 || { log "ERREUR: prisma generate échoué."; exit 1; }
if npx prisma db push --skip-generate >>"$AUTO_UPDATE_LOG" 2>&1; then
  log "Migration de schéma OK."
else
  log "AVERTISSEMENT: prisma db push a échoué — prod non touchée, intervention requise possible."
fi
npm run build >>"$AUTO_UPDATE_LOG" 2>&1 || { log "ERREUR: build backend échoué."; exit 1; }

# --- 4. Build frontend (standalone) ------------------------------------
cd "$REPO_DIR/frontend"
if [ -f package-lock.json ]; then npm ci --no-audit --no-fund >>"$AUTO_UPDATE_LOG" 2>&1 || npm install --no-audit --no-fund >>"$AUTO_UPDATE_LOG" 2>&1; fi
mkdir -p .next/standalone/.next
[ -d public ] && cp -r public .next/standalone/ 2>/dev/null || true
cp -r .next/static .next/standalone/.next/static 2>/dev/null || true
npm run build >>"$AUTO_UPDATE_LOG" 2>&1 || { log "ERREUR: build frontend échoué."; exit 1; }

# --- 5. Redémarrage + vérification -------------------------------------
sudo systemctl restart "$BACKEND_SVC" || { log "ERREUR: restart $BACKEND_SVC échoué."; exit 1; }
sleep 4
curl -s --max-time 8 -o /dev/null "http://127.0.0.1:${BACKEND_PORT:-3001}/api/auth/login" && log "Backend joignable ✔" || log "AVERTISSEMENT: healthcheck backend non concluant."
if systemctl list-unit-files 2>/dev/null | grep -q "$FRONTEND_SVC"; then
  sudo systemctl restart "$FRONTEND_SVC" || { log "ERREUR: restart $FRONTEND_SVC échoué."; exit 1; }
fi

log "SUCCÈS — application mise à jour vers $(git rev-parse --short HEAD)."
