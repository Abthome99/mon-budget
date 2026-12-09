#!/usr/bin/env bash
# =====================================================================
# Mon Budget — Installeur de la mise à jour AUTOMATIQUE (VM Linux)
#
# Usage :  sudo bash scripts/install-auto-update.sh [INTERVALLE_MIN]
#   Exemple : sudo bash scripts/install-auto-update.sh 15    (toutes les 15 min)
#             sudo bash scripts/install-auto-update.sh 60    (toutes les heures)
#
# Installe :
#   - /usr/local/bin/mon-budget-auto-update.sh   (copie du script de maj)
#   - /etc/systemd/system/mon-budget-auto-update.service
#   - /etc/systemd/system/mon-budget-auto-update.timer
#
# La VM pousse alors vers GitHub (dépôt public = lecture sans authentification)
# et se met à jour seule dès qu'un commit est poussé sur main.
# Logs : journalctl -u mon-budget-auto-update.service -f  ou  /var/log/mon-budget-auto-update.log
# =====================================================================
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Usage: sudo bash $0"; exit 1; fi

INTERVAL_MIN="${1:-15}"
case "$INTERVAL_MIN" in ''|*[!0-9]*) echo "INTERVALLE invalide: $INTERVAL_MIN (nombre de minutes)"; exit 1;; esac

green() { printf '\033[1;32m==> %s\033[0m\n' "$*"; }

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$(dirname "$SCRIPT_DIR")"
REPO_DEFAULT="/root/mon-budget"
[ -d "$APP_DIR/.git" ] && REPO_DEFAULT="$APP_DIR"

# --- 1. Copier le script de mise à jour -------------------------------
green "Installation du script auto-update..."
cp "$SCRIPT_DIR/auto-update.sh" /usr/local/bin/mon-budget-auto-update.sh
chmod 755 /usr/local/bin/mon-budget-auto-update.sh
mkdir -p /var/log /var/backups/mon-budget
# Le log doit être lisible par la machine sans utilisateur spécifique :
touch /var/log/mon-budget-auto-update.log && chmod 644 /var/log/mon-budget-auto-update.log

# --- 2. Env (surchargeable manuellement) -------------------------------
green "Création de /etc/mon-budget/auto-update.env..."
mkdir -p /etc/mon-budget
if [ ! -f /etc/mon-budget/auto-update.env ]; then
  cat > /etc/mon-budget/auto-update.env <<ENV
# Chemin du dépôt sur cette machine
REPO_DIR=$REPO_DEFAULT
BACKEND_SVC=mon-budget-backend
FRONTEND_SVC=mon-budget-frontend
BACKUP_DIR=/var/backups/mon-budget
DB_NAME=mon_budget
AUTO_UPDATE_LOG=/var/log/mon-budget-auto-update.log
ENV
fi
chmod 600 /etc/mon-budget/auto-update.env

# --- 3. Service systemd (type oneshot) ----------------------------------
green "Installation du service systemd..."
cat > /etc/systemd/system/mon-budget-auto-update.service <<UNIT
[Unit]
Description=Mon Budget — mise à jour automatique depuis GitHub
Wants=network-online.target
After=network-online.target
ConditionPathExists=!/tmp/mon-budget-manual-hold

[Service]
Type=oneshot
ExecStart=/usr/local/bin/mon-budget-auto-update.sh
User=root
Environment=HOME=/root
StandardOutput=journal+append
StandardError=journal+append
# Sécurité : aucune capacité superflue, pas d'accès réseau au socket Docker (inexistant ici)
ProtectSystem=full
NoNewPrivileges=yes
UNIT

# --- 4. Timer systemd -----------------------------------------------------
green "Installation du timer (toutes les $INTERVAL_MIN minutes)..."
cat > /etc/systemd/system/mon-budget-auto-update.timer <<TIMER
[Unit]
Description=Mon Budget — déclencheur de mise à jour automatique

[Timer]
OnBootSec=3min
OnUnitActiveSec=${INTERVAL_MIN}min
RandomizedDelaySec=60
Persistent=true

[Install]
WantedBy=timers.target
TIMER

# --- 5. Activation ---------------------------------------------------------
green "Activation..."
systemctl daemon-reload
systemctl enable mon-budget-auto-update.timer --now

# Premier run immédiat en arrière-plan (ne bloque pas l'installation)
(systemctl start mon-budget-auto-update.service || true) &

green "Terminé ✔"
echo ""
echo "La VM vérifiera GitHub toutes les $INTERVAL_MIN minutes."
echo "  Voir le timer   : systemctl status mon-budget-auto-update.timer"
echo "  Voir un run     : journalctl -u mon-budget-auto-update.service -n 50 --no-pager"
echo "  Log fichier     : tail -f /var/log/mon-budget-auto-update.log"
echo "  Désactiver      : sudo systemctl disable --now mon-budget-auto-update.timer"
echo "  Pause temporaire: sudo touch /tmp/mon-budget-manual-hold && rm -f après"