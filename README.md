# Mon Budget

Application web de gestion de budget personnel — V1.0 conforme au cahier des charges technique du 5 décembre 2026.

## Stack
| Couche | Technologie |
|---|---|
| Frontend | Next.js · React · TypeScript · Tailwind · Recharts |
| Backend | NestJS · API REST · Swagger/OpenAPI |
| Données | PostgreSQL · Prisma ORM |
| Sécurité | Argon2id · cookies HttpOnly/Secure/SameSite · isolation par utilisateur |
| Infra | Docker Compose · Nginx (reverse proxy + TLS) |

## Périmètre V1 (cahier des charges, sections 2 et 4)
- Inscription / connexion / profil (AUTH-01 → AUTH-07)
- Tableau de bord : soldes, revenus/dépenses, reste à vivre, budgets consommés
- Comptes financiers + transferts internes (RG-004)
- Transactions : revenu, dépense, transfert — saisie manuelle et import
- Catégories personnalisables (fournies par défaut via seed)
- Budgets avec alertes 50 % / 80 % / 100 %
- **Import CSV/XLSX avec détection de doublons** (empreinte SHA-256 : compte + date + montant + libellé normalisé + référence)
- Objectifs d'épargne et contributions
- Statistiques, rapport mensuel/annuel, exports CSV et PDF
- RGPD : effacement du compte, portabilité des données

Hors périmètre V1 : Open Banking, IA, app mobile native, extraction PDF.

## Déploiement sur une autre VM

```bash
# 1. Transférer le projet vers la VM
tar -czf mon-budget.tar.gz mon-budget/
scp mon-budget.tar.gz user@vm-ip:~/
ssh user@vm-ip "tar xzf ~/mon-budget.tar.gz && cd mon-budget"

# 2. Déploiement automatique (Docker + secrets générés)
./scripts/deploy-vm.sh            # HTTP interne
./scripts/deploy-vm.sh --with-ssl # HTTPS avec certificat auto-signé
```

Le script génère des mots de passe aléatoires (Postgres + secret), applique le schéma de base et affiche les URL d'accès. Prérequis : Docker Compose v2.

## Démarrage rapide (local)

```bash
# 1. Base de données
docker compose up -d db
export POSTGRES_PASSWORD=change-me BACKEND_SECRET=$(openssl rand -hex 32)

# 2. Backend (API + Swagger sur /api/docs)
cd backend && npm install
cp .env.example .env   # DATABASE_URL, SECRET_KEY, MAIL_PROVIDER_KEY
npx prisma migrate dev --name init
npm run start:dev      # http://localhost:3001/api

# 3. Frontend
cd ../frontend && npm install
npm run dev            # http://localhost:3000
```

## Import de relevés (fonctionnalité prioritaire)
Formats acceptés : **CSV** et **XLSX** (max 10 Mo, vérification magic bytes).
Flux en 8 étapes (section 4.7) : sélection → compte → analyse automatique des colonnes → mapping si besoin → prévisualisation → détection des doublons → confirmation (transactionnelle, tout ou rien) → bilan importées/ignorées/rejetées.

Règles clés :
- Un doublon exact (même empreinte) est **signalé mais jamais supprimé** ; il n'est pas réimporté par défaut.
- Une similarité à ±3 jours et même montant est simplement signalée comme « opération similaire ».
- L'annulation d'un lot est refusée si des transactions du lot ont été modifiées depuis l'import.

## Tests
```bash
cd backend && npm test        # unitaires : soldes (REC-04), doublons (REC-09)
cd frontend && npm run lint   # à étendre avec Playwright (tests E2E, section 12)
```

## Sauvegarde et restauration (REC-13)
```bash
./scripts/backup.sh           # dump PostgreSQL chiffré + rétention 30 jours
gunzip -c db-...sql.gz | ./scripts/restore.sh /dev/stdin   # voir scripts/restore.sh
```

## Sécurité (section 9)
- Mots de passe Argon2id, sessions par cookie HttpOnly + hash SHA-256 en base.
- Chaque requête API filtre systématiquement par `userId` — connaître un identifiant ne donne jamais accès aux données d'un autre utilisateur (RG-010).
- Fichiers importés : taille/magic bytes vérifiés, stockage hors répertoire public, suppression après traitement.
- Montants : `NUMERIC(15,2)` en base, `decimal` string côté DTO — jamais de flottant binaire.

## Structure
```
mon-budget/
├── backend/          NestJS + Prisma (auth, comptes, transactions,
│                     categories, budgets, imports, savings, statistics,
│                     reports, notifications, users)
├── frontend/         Next.js App Router (login, register, dashboard,
│                     transactions, accounts, budgets, savings, import,
│                     reports, settings)
├── nginx/            reverse proxy + en-têtes de sécurité
├── scripts/          backup.sh / restore.sh
└── docker-compose.yml
```
