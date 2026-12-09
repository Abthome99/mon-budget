#!/usr/bin/env bash
# =====================================================================
# Mon Budget - Déploiement natif systemd + nginx pour Debian/Ubuntu
#
# Installera/configurera : Node.js 20 LTS, PostgreSQL, backend NestJS,
# frontend Next.js (mode standalone) et nginx (reverse proxy port 80).
#
# Usage :  sudo bash scripts/deploy-native.sh [--port-http 80]
# Prérequis : être root ou sudo ; accès internet ; le dépôt déjà cloné.
# =====================================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

# Port HTTP par défaut : 80. Surcharge possible : --port-http 8080
HTTP_PORT=80
if [ "${1:-}" = "--port-http" ]; then
  HTTP_PORT="${2:?Usage: sudo bash scripts/deploy-native.sh [--port-http PORT]}"
fi

SERVICE_USER="${SUDO_USER:-root}"
APP_GROUP="${SERVICE_USER}"
BACKEND_PORT=3001
FRONTEND_PORT=3000
DB_NAME="mon_budget"
DB_USER="monbudget"

green()  { printf '\033[0;32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[1;33m%s\033[0m\n' "$*"; }
err()    { printf '\033[0;31mERREUR : %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = "0" ] || err "Lancez ce script avec sudo : sudo bash scripts/deploy-native.sh"
green "==> Mon Budget — déploiement natif dans $APP_DIR (utilisateur de service : $SERVICE_USER)"

# ---------------------------------------------------------------------
# 1/5 paquets système + Node.js 20 LTS
# ---------------------------------------------------------------------
green "==> 1/5 Paquets système et Node.js 20 LTS..."
apt-get update -y
apt-get install -y curl gnupg ca-certificates postgresql postgresql-contrib nginx git

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v//; s/\.\([0-9]*\).*/\1/')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
node -v && npm -v

# ---------------------------------------------------------------------
# 2/5 PostgreSQL : base + utilisateur dedicated (mot de passe aléatoire)
# ---------------------------------------------------------------------
green "==> 2/5 PostgreSQL..."
systemctl enable postgresql --now >/dev/null 2>&1 || systemctl start postgresql
DB_PASS="$(openssl rand -hex 24)"
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASS';"
fi
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1; then
  sudo -u postgres createdb -O $DB_USER $DB_NAME
fi
green "    Base '$DB_NAME' et utilisateur '$DB_USER' prêts."

# ---------------------------------------------------------------------
# 3/5 Backend : .env, install, Prisma (generate + db push), build
# ---------------------------------------------------------------------
green "==> 3/5 Backend NestJS..."
cd "$APP_DIR/backend"
if [ ! -f .env ]; then
  cat > .env <<ENV
DATABASE_URL="postgresql://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME?schema=public"
PORT=$BACKEND_PORT
NODE_ENV=production
ENV
  chmod 600 .env; chown $SERVICE_USER:$APP_GROUP .env
fi
npm install --no-audit --no-fund
export DATABASE_URL="$(grep '^DATABASE_URL' .env | cut -d'"' -f2)"
npx prisma generate
npx prisma db push   # crée/mets à jour le schéma (aucune perte de données en V1)
npm run build        # -> dist/src/main.js
chown -R $SERVICE_USER:$APP_GROUP "$APP_DIR/backend" 2>/dev/null || true

# ---------------------------------------------------------------------
# 4/5 Frontend Next.js : install, build standalone
# ---------------------------------------------------------------------
green "==> 4/5 Frontend Next.js..."
cd "$APP_DIR/frontend"
if [ ! -f .env.production ]; then
  echo "NEXT_PUBLIC_API_URL=" > .env.production   # same-origin via nginx (/api proxifié)
fi
npm install --no-audit --no-fund
npm run build   # output: standalone (next.config.js)
# Le mode standalone exige static + public dans .next/standalone :
mkdir -p .next/standalone/.next
[ -d public ] && cp -r public .next/standalone/ 2>/dev/null || true
cp -r .next/static .next/standalone/.next/static 2>/dev/null || true
chown -R $SERVICE_USER:$APP_GROUP "$APP_DIR/frontend" 2>/dev/null || true

# ---------------------------------------------------------------------
# 5/5 systemd (backend + frontend) et nginx
# ---------------------------------------------------------------------
green "==> 5/5 Services systemd et nginx..."
cat > /etc/systemd/system/mon-budget-backend.service <<UNIT
[Unit]
Description=Mon Budget - API NestJS
After=network.target postgresql.service
Wants=postgresql.service
[Service]
User=$SERVICE_USER
WorkingDirectory=$APP_DIR/backend
EnvironmentFile=-$APP_DIR/backend/.env
ExecStart=/usr/bin/node dist/src/main.js
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal
[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/mon-budget-frontend.service <<UNIT
[Unit]
Description=Mon Budget - Frontend Next.js (standalone)
After=network.target mon-budget-backend.service
[Service]
User=$SERVICE_USER
WorkingDirectory=$APP_DIR/frontend/.next/standalone
Environment=NODE_ENV=production PORT=$FRONTEND_PORT HOSTNAME=0.0.0.0
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal
[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable mon-budget-backend mon-budget-frontend --now

cat > /etc/nginx/sites-available/mon-budget <<NGINX
server {
  listen $HTTP_PORT default_server;
  server_name _;

  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Referrer-Policy strict-origin-when-cross-origin always;

  client_max_body_size 10m;   # imports CSV/XLSX (section 9.2)

  location /api/ {
    proxy_pass http://127.0.0.1:$BACKEND_PORT/api/;   # URI transmise telle quelle
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }

  location / {
    proxy_pass http://127.0.0.1:$FRONTEND_PORT/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
NGINX
ln -sf /etc/nginx/sites-available/mon-budget /etc/nginx/sites-enabled/mon-budget
rm -f /etc/nginx/sites-enabled/default   # évite le conflit de default_server
nginx -t && systemctl reload nginx || systemctl restart nginx

# ---------------------------------------------------------------------
# Compte admin initial : créé automatiquement (idempotent) avec un mot
# de passe aléatoire affiché UNE seule fois + copié dans admin-credentials.txt.
# ---------------------------------------------------------------------
green "==> Création du compte administrateur initial..."
bash "$APP_DIR/scripts/create-admin.sh" || yellow "    (Compte admin non créé — relancez : bash scripts/create-admin.sh)"

IP_ADDR=$(hostname -I 2>/dev/null | awk '{print $1}')
echo ""
green "============================================================="
green " Mon Budget déployé nativement :"
green "   Application : http://${IP_ADDR:-localhost} (port $HTTP_PORT)"
green "   API Swagger : http://${IP_ADDR:-localhost}/api/docs"
green "   Inscription : http://${IP_ADDR:-localhost}/register"
green "-------------------------------------------------------------"
green " Commandes utiles :"
green "   systemctl status mon-budget-backend mon-budget-frontend"
green "   journalctl -u mon-budget-backend -f     # logs API en direct"
green "   journalctl -u mon-budget-frontend -f    # logs frontend"
echo ""
yellow "Mot de passe PostgreSQL généré : $DB_PASS"
yellow "(consigné dans backend/.env — ne le partagez pas)"
green "============================================================="