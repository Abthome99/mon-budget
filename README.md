# Mon Budget

Application web de gestion de budget personnel — V1.0 conforme au cahier des charges technique du 5 décembre 2026.
Langue : français · Devise : EUR · Utilisateurs : particuliers (espace privé par compte).

## Stack
| Couche | Technologie |
|---|---|
| Frontend | Next.js 14 · React · TypeScript · Tailwind CSS · composants style shadcn/ui (Radix + CVA) · Motion (animations) · lucide-react (icônes) · Recharts · mode sombre/clair natif |
| Backend | NestJS · API REST · Swagger/OpenAPI |
| Données | PostgreSQL 16+ · Prisma ORM 5.22 |
| Sécurité | Argon2id · cookies HttpOnly + SameSite=Lax · isolation par utilisateur (RG-010) |
| Infra | **Déploiement natif Debian/Ubuntu : systemd + nginx** · Docker Compose en option |

## Interface (UI FinTech)
- **Design system** : tokens CSS variables clair/sombre (`app/globals.css`), composants réutilisables dans `components/ui/` (button, card, input, badge, progress, table, dialog), helper `cn()` (clsx + tailwind-merge).
- **Thème** : mode clair ET sombre (toggle dans la topbar + page Paramètres), persistance `localStorage`, anti-flash via script inline.
- **Animations** : Motion (framer-motion) — entrées de pages, cascade des cartes KPI, jauges animées, micro-interactions; transitions de navigation fluides.
- **Icônes** : lucide-react, cohérentes sur toute l'application.
- **Responsive** : sidebar desktop 260 px → drawer mobile avec overlay; tableaux scrollables horizontalement.
- **Accessibilité** : labels/`htmlFor`, `aria-*`, rôles ARIA (dialog, radio-group, navigation), contrastes AA, `prefers-reduced-motion` respecté par Motion, focus visibles.

## Périmètre V1
- Inscription / connexion / profil (auto-login à l'inscription), suppression RGPD du compte
- Tableau de bord : solde total, revenus/dépenses du mois, reste à vivre, budgets consommés, dernières transactions
- Comptes financiers + transferts internes atomiques (RG-004)
- Transactions : revenu, dépense, transfert — saisie manuelle **et import CSV/XLSX**
- Catégories personnalisables (17 catégories par défaut fournies au seed)
- Budgets par catégorie / globaux avec alertes 50 % / 80 % / 100 % (y compris à la création d'un budget déjà entamé)
- **Import CSV/XLSX avec détection de doublons** : empreinte SHA-256 (compte + date + montant + libellé normalisé + référence), prévisualisation, confirmation transactionnelle (tout ou rien), annulation d'un lot si non modifié
- Objectifs d'épargne et contributions historisées (ne touchent jamais aux soldes réels — RG-006)
- Statistiques (taux d'épargne, évolution mensuelle), rapports JSON + **PDF**, exports CSV/PDF
- Montants `NUMERIC(15,2)` partout — jamais de flottant binaire

Hors périmètre V1 : Open Banking, IA, app mobile native, extraction PDF.

---

# 🚀 Installation (recommandé : Debian / Ubuntu, sans Docker)

## Prérequis
- Debian 12+ ou Ubuntu 22.04+ (root/sudo), accès internet
- Rien d'autre : le script installe Node.js 20 LTS, PostgreSQL et nginx

## Installation en une commande
```bash
git clone https://github.com/Abthome99/mon-budget.git
cd mon-budget
sudo bash scripts/deploy-native.sh            # HTTP sur le port 80
# ou : sudo bash scripts/deploy-native.sh --port-http 8080   (port alternatif)
# ou : sudo bash scripts/deploy-native.sh --with-ssl         (HTTPS auto-signé, port 443 + redirection 80)
```

Le script est **idempotent** : relançable sans danger (les `.env` existants sont conservés, aucune donnée n'écrasée).

### Ce que fait `deploy-native.sh`
| Étape | Détail |
|---|---|
| 1. Système | apt : PostgreSQL, nginx, git ; Node.js 20 LTS via NodeSource si absent |
| 2. Base | utilisateur `monbudget` + base `mon_budget`, **mot de passe aléatoire** → `backend/.env` (chmod 600) |
| 3. Backend | `npm install` → `prisma generate` → `prisma db push` → build → service systemd `mon-budget-backend` (port 3001) |
| 4. Frontend | build Next.js **standalone** → service systemd `mon-budget-frontend` (port 3000, HOSTNAME=0.0.0.0) |
| 5. nginx | reverse proxy port HTTP : `/api/` → backend, `/` → frontend ; en-têtes de sécurité ; upload limité à 10 Mo pour les imports |
| 6. Admin | création du compte admin initial avec **mot de passe généré** (voir ci-dessous) |

## Connexion initiale — compte admin généré
Le mot de passe est affiché **une seule fois** en fin d'installation et copié dans `backend/admin-credentials.txt` (droits 600, exclu de git) :

```
E-mail     : admin@mon-budget.local
Mot de passe: Xk9#mP2vQ$7wRz!4aB   <-- à noter immédiatement
```

Se connecter sur `http://IP_DE_LA_VM/login` avec ces identifiants.

| Besoin | Commande |
|---|---|
| Régénérer le mot de passe admin (oublié) | `ADMIN_FORCE=1 bash scripts/create-admin.sh` |
| Changer l'e-mail admin | `ADMIN_EMAIL=vous@domaine.fr bash scripts/create-admin.sh` |
| Créer un autre compte via l'API | `POST /api/auth/register` (ou `/register` dans le navigateur) |

## URL & gestion des services
```
Application web : http://IP_DE_LA_VM/          (port 80, ou celui choisi)
API + Swagger   : http://IP_DE_LA_VM/api/docs
Inscription     : http://IP_DE_LA_VM/register
```
```bash
systemctl status mon-budget-backend mon-budget-frontend     # état
journalctl -u mon-budget-backend -f                         # logs API en direct
sudo systemctl restart mon-budget-backend                   # redémarrer l'API
```

## Mettre à jour le projet
```bash
cd mon-budget && git pull
cd backend && npm install --no-audit --no-fund && npx prisma generate && npm run build
sudo systemctl restart mon-budget-backend
# Frontend si des pages ont changé : cd ../frontend && npm install && npm run build && sudo systemctl restart mon-budget-frontend
```

## Recette fonctionnelle automatique (66 vérifications)
Après installation ou mise à jour, validez toute l'API d'un coup :
```bash
cd mon-budget && bash scripts/e2e-test.sh
# → RÉSULTAT : 66 réussites / 0 échecs
```
Couvre : auth & sessions, comptes & soldes (RG-001→005), transferts nets, catégories, budgets + alertes, épargne, statistiques, rapports JSON/PDF, exports CSV, **import CSV + détection de doublons + annulation de lot (REC-07/09/13)**, isolation multi-utilisateurs.

---

# 🐳 Option Docker (alternative)
```bash
docker compose up -d --build     # nécessite .env avec POSTGRES_PASSWORD et BACKEND_SECRET
docker compose logs -f backend
docker compose ps          # tous les services doivent être Up + (healthy) — healthchecks configurés
```
Sécurité intégrée : images officielles épinglées en majeureure mineure, utilisateurs non-root (`USER node`), aucune capacité `privileged`, secrets via variables d'environnement uniquement, limites mémoire/CPU par service, politiques `restart: unless-stopped`, base PostgreSQL non exposée sur le réseau hôte.
Note : les images sont `node:20-bookworm-slim` (OpenSSL requis par Prisma) ; nginx résout les upstreams à l'exécution (`resolver 127.0.0.11`) pour ne jamais planter si un service démarre tardivement.

# 🧪 Démarrage en dev local
```bash
# Base : PostgreSQL local ou `docker compose up -d db`
cd backend
cp .env.example .env            # DATABASE_URL, PORT...
npm install && npx prisma db push && npm run start:dev   # API : http://localhost:3001/api (+ /api/docs)

cd ../frontend && npm install && npm run dev             # Web : http://localhost:3000
# Tests unitaires (soldes REC-04, doublons REC-09) : cd backend && npm test
```

---

## Import de relevés bancaires (fonctionnalité prioritaire)
Formats acceptés : **CSV** et **XLSX** (max 10 Mo, vérification des magic bytes). PDF/OFX hors V1.

Flux en 8 étapes (cahier des charges §4.7) : sélection du fichier → choix du compte → analyse automatique des colonnes (débit/crédit FR et EN) → mapping manuel si besoin → prévisualisation → détection des doublons → confirmation **transactionnelle** (tout ou rien) → bilan importées / ignorées / rejetées + historique des lots.

Règles clés :
- Un doublon exact (même empreinte SHA-256) est **signalé mais jamais supprimé** ; il n'est pas réimporté par défaut.
- Une opération similaire (même compte, ±3 jours, même montant) est signalée sans blocage.
- Les opérations confirmées sont **validées immédiatement** et comptabilisées dans les soldes/statistiques ; le lot reste annulable (`POST /api/imports/:id/cancel`) tant que ses transactions n'ont pas été modifiées.

## Sauvegarde & restauration (REC-13)
```bash
# Native : dump + restauration via pg_dump/pg_restore (cron quotidien recommandé)
sudo -u postgres pg_dump mon_budget | gzip > backup-$(date +%F).sql.gz
sudo -u postgres psql -U postgres mon_budget < backup-2026-12-06.sql.gz

# Docker : scripts dédiés
./scripts/backup.sh            # chiffré (gpg) + rétention 30 jours
bash scripts/restore.sh <fichier.sql.gz>
```

## Sécurité (§9 du cahier des charges)
- Mots de passe **Argon2id**, sessions par cookie HttpOnly + hash SHA-256 en base ; flag `Secure` adaptatif (HTTPS uniquement).
- Chaque requête API filtre systématiquement par `userId` — connaître un identifiant ne donne jamais accès aux données d'un autre utilisateur (RG-010, vérifié en E2E T43/T43b).
- Fichiers importés : taille et magic bytes vérifiés, stockage hors répertoire public, suppression après traitement ; aucun chemin de fichier bancaire exposé.
- Limitation des tentatives de connexion ; journalisation des opérations sensibles (`audit_logs`).
- RGPD : effacement du compte, portabilité des données, minimisation.

## Structure du dépôt
```
mon-budget/
├── backend/                  NestJS + Prisma (auth, accounts, transactions, categories,
│                             budgets, imports, savings, statistics, reports, notifications)
│   ├── prisma/schema.prisma  modèle PostgreSQL complet (12 tables, index, UUID)
│   └── scripts/create-admin.ts
├── frontend/                 Next.js App Router (login, register, dashboard, transactions,
│                             accounts, budgets, savings, import, reports, settings)
├── nginx/                    nginx.conf (HTTPS prod) + nginx-http.conf (HTTP interne)
├── scripts/
│   ├── deploy-native.sh      ⭐ installation Debian/Ubuntu clé en main
│   ├── create-admin.sh       compte admin + mot de passe généré
│   ├── e2e-test.sh           recette API complète (66 tests)
│   ├── backup.sh / restore.sh
│   └── deploy-vm.sh          variante Docker
├── docker-compose.yml        backend + frontend + PostgreSQL + nginx
└── README.md
```

## Dépannage rapide
| Symptôme | Cause fréquente | Solution |
|---|---|---|
| `401` systématique après connexion | cookie rejeté (HTTP vs HTTPS) | le flag Secure est adaptatif depuis le commit 435c322 — faire `git pull` + rebuild backend |
| `host not found in upstream backend` | nginx démarre avant les services | résolu : résolution paresseuse + `depends_on` (commit 511c265) |
| `PrismaClientInitializationError … openssl` | image sans libssl | images `bookworm-slim` + `apt install openssl` dans l'image finale (commit ff32f71) |
| Port 80 déjà pris | autre site nginx | `--port-http 8080` ou retirer le site concurrent |
| Échec d'une étape d'installation | regarder la sortie du script | `journalctl -u mon-budget-backend -n 50` |
