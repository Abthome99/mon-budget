#!/usr/bin/env bash
# Restauration d'une sauvegarde (REC-13 : procédure testée).
# Usage : ./scripts/restore.sh <fichier.sql.gz[.gpg]>
set -euo pipefail

FILE="${1:?Usage: restore.sh <backup.sql.gz> ou <backup.sql.gz.gpg>}"
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT

# Déchiffrement si nécessaire.
if [[ "$FILE" == *.gpg ]]; then
  gpg --batch --yes --decrypt --output "$TMP" "$FILE"
else
  cp "$FILE" "$TMP"
fi

# Restauration dans PostgreSQL (arrêter le backend avant).
gunzip -c "$TMP" | PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST:-localhost}" -U "${POSTGRES_USER:-monbudget}" mon_budget

echo "Restauration terminée. Vérifiez la cohérence des données puis redémarrez le backend."
