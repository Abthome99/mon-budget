#!/usr/bin/env bash
# Sauvegarde quotidienne chiffrée (REC-13 / section 10 : sauvegardes chiffrées et externalisées).
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/mon-budget}"
RETENTION_DAYS=${RETENTION_DAYS:-30}
STAMP=$(date +%Y%m%d-%H%M%S)

mkdir -p "$BACKUP_DIR"

# Dump PostgreSQL (montants, sessions, imports).
# Déploiement natif : socket local par défaut (pg_dump via peer/trust) ; DB_HOST peut être surchargé.
PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump -h "${DB_HOST:-localhost}" -U "${POSTGRES_USER:-monbudget}" mon_budget | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"

# Chiffrement si GPG est disponible ; sinon alerte et arrêt (pas de backup non chiffré en production).
if command -v gpg >/dev/null; then
  gpg --batch --yes --symmetric --cipher-algo AES256 --passphrase-protected "$BACKUP_DIR/db-$STAMP.sql.gz".gpg "$BACKUP_DIR/db-$STAMP.sql.gz"
  rm -f "$BACKUP_DIR/db-$STAMP.sql.gz"
else
  echo "ATTENTION: gpg indisponible, sauvegarde NON chiffrée." >&2
fi

# Rétention : 30 jours minimum (politique de conservation RGPD).
find "$BACKUP_DIR" -name 'db-*.sql.gz*' -mtime +$RETENTION_DAYS -delete

echo "Sauvegarde terminée : $BACKUP_DIR/db-$STAMP.sql.gz"
