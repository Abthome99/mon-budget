#!/usr/bin/env bash
# =====================================================================
# Déploiement de Mon Budget sur une VM (Ubuntu/Debian)
# Usage : scp la branche puis ./scripts/deploy-vm.sh [--with-ssl]
# Prérequis VM : Docker + Docker Compose v2 (ou apt install docker.io).
# =====================================================================
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

# --- 1. Vérifications ---
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker est requis. Installez-le : sudo apt-get update && sudo apt-get install -y docker.io"
  exit 1
fi
sudo docker info >/dev/null 2>&1 || { echo "Ajoutez votre utilisateur au groupe docker : sudo usermod -aG docker $USER"; }

# --- 2. Secrets robustes générés automatiquement ---
if [ ! -f .env ]; then
  cat > .env <<ENVFILE
POSTGRES_USER=monbudget
POSTGRES_PASSWORD=$(openssl rand -hex 32)
BACKEND_SECRET=$(openssl rand -hex 64)
MAIL_PROVIDER_KEY=
ENVFILE
  chmod 600 .env
  echo "✓ Fichier .env créé avec des secrets aléatoires (droits 600)."
fi

# --- 3. Mode d'accès : HTTPS (certificat auto-signé) ou HTTP interne (défaut) ---
# On choisit le fichier de config nginx monté par docker-compose via NGINX_CONF,
# au lieu de modifier les fichiers en place (évite les états incohérents après git pull).
set_nginx_conf() {
  if grep -q '^NGINX_CONF=' .env 2>/dev/null; then
    sed -i "s|^NGINX_CONF=.*|NGINX_CONF=$1|" .env
  else
    echo "NGINX_CONF=$1" >> .env
  fi
}

if [ "${1:-}" = "--with-ssl" ]; then
  mkdir -p nginx/certs
  if [ ! -f nginx/certs/mon-budget.crt ]; then
    openssl req -x509 -newkey rsa:4096 -nodes -days 365 \
      -keyout nginx/certs/mon-budget.key -out nginx/certs/mon-budget.crt \
      -subj "/CN=mon-budget"
    echo "✓ Certificat auto-signé généré (à remplacer par un vrai cert en production)."
  fi
  set_nginx_conf "./nginx/nginx.conf"
else
  # Mode HTTP interne : aucun certificat requis, accès direct sur le port 80.
  set_nginx_conf "./nginx/nginx-http.conf"
fi

# --- 4. Build et démarrage ---
sudo docker compose up -d --build

# --- 5. Migration de la base + seed ---
DB_CONTAINER=$(sudo docker compose ps -q db)
sleep 5
docker exec "$DB_CONTAINER" sh -c 'until pg_isready -U monbudget; do sleep 1; done'
echo "✓ Base PostgreSQL prête."

# Schéma appliqué au premier run (pas de migrations versionnées pour l'instant).
# En production continue : générer des migrations (`npx prisma migrate dev`) puis `migrate deploy`.
sudo docker compose exec -T backend sh -c 'npx prisma db push --accept-data-loss=false || npx prisma migrate deploy'

# --- 6. Résumé d'accès ---
IP=$(hostname -I | awk '{print $1}')
PORT_HTTP=80; [ "${1:-}" = "--with-ssl" ] && PORT_HTTP=443
echo ""
echo "============================================================="
echo " Mon Budget déployé :"
echo "   Application : http://$IP:$PORT_HTTP  (frontend)"
echo "   API/Swagger : http://$IP:$PORT_HTTP/api/docs  (backend)"
echo "============================================================="
