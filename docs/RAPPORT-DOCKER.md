# Rapport d'audit & de nettoyage Docker — Mon Budget
_Spec §15 — Audit complet de l'infrastructure conteneurisation_

## Périmètre et honnêteté méthodologique
Cet audit a été réalisé **au niveau des fichiers du dépôt** (compose, Dockerfiles, configurations nginx,
scripts). L'environnement d'analyse **ne disposait pas de démon Docker** : les étapes §E « Construction /
démarrage / tests de conteneurs » n'ont donc PAS été exécutées ici et ne sont en aucune partie simulées.
Un runbook exact est fourni en fin de document pour être exécuté sur le serveur cible, seul lieu où elles
sont significatives.

---

## A. Inventaire AVANT nettoyage

| Élément | Fichiers trouvés | État |
|---|---|---|
| Compose | `docker-compose.yml` (unique — aucun duplicate compose.yaml/.yaml) | À durcir : pas de restart policy, healthchecks absents hors db, limites de ressources absentes |
| Dockerfiles | `backend/Dockerfile`, `frontend/Dockerfile` | Récents et cohérents (multi-stage, USER node, bookworm-slim côté backend pour OpenSSL/Prisma) ; MAIS le backend embarquait TOUTES les devDependencies dans l'image finale |
| .dockerignore | `backend/.dockerignore`, `frontend/.dockerignore` | frontend OUBLIAIT `.env` (secrets potentiellement cuits dans l'image via `COPY . .`) |
| Reverse proxy | `nginx/nginx.conf` (HTTPS) + `nginx/nginx-http.conf` (HTTP interne), sélectionnés par `${NGINX_CONF}` | Sains : résolution paresseuse Docker (pas de crash upstream), en-têtes sécurité, ports 80/443 |
| Scripts | `deploy-native.sh` (méthode principale), `deploy-vm.sh` (variante Docker — toujours référencé par README + compose → CONSERVÉ), `backup.sh`/`restore.sh` (pg_dump/pg_restore), `e2e-test.sh`, `create-admin.sh` | Aucun orphelin |
| Secrets | `.env` gitignoré ✔ ; compose : `${POSTGRES_PASSWORD:?required}` (garde-fou OK) mais `JWT_SECRET: ${BACKEND_SECRET:?required}` **jamais lu par le code** | Secret factice imposé → friction + illusion de sécurité |
| Volumes/réseaux | 1 volume nommé (`pgdata`), réseau default compose | Rien d'obsolète côté fichier ; état runtime à inspecter sur le serveur (§F) |

## B. Suppressions / retraits effectués (après vérification d'inutilisation)

1. **`JWT_SECRET` retiré du compose** : grep exhaustif = 0 lecture dans `backend/src/` (l'authentification
   réelle utilise des jetons de session aléatoires stockés en base + Argon2id). Commentaire explicatif
   laissé dans le compose ; `.env.example` mis en cohérence.
2. **Aucun fichier Docker supprimé** : rien d'obsolète trouvé (pas de compose legacy, pas de Dockerfile
   orphelin). `deploy-vm.sh` conservé car encore documenté comme variante Docker.
3. **Rien touché côté données** : volume `pgdata`, bases PostgreSQL et sauvegardes non contactés
   (§ règle absolue du spec respectée).

## C. Fichiers modifiés (reconstruction de l'environnement)

| Fichier | Modification |
|---|---|
| `docker-compose.yml` | + `restart: unless-stopped` × 4 ; healthchecks backend/frontend/nginx (sondes Node fetch — fetch global disponible, aucune dépendance curl ajoutée) ; frontend→backend en `condition: service_healthy` ; limites mémoire/CPU par service |
| `backend/Dockerfile` | + `npm prune --omit=dev && rm -rf /root/.npm` après build : image finale sans jest/tsc/etc. (surface d'attaque §D réduite) |
| `backend/package.json` | CLI `prisma` déplacé devDependencies → dependencies : le `npx prisma db push` du déploiement continue de fonctionner APRÈS le prune ci-dessus |
| `frontend/.dockerignore` | + `.env`, `.env.*` (empêche toute fuite de secrets dans les couches d'image) |
| `.env.example` | Précise que BACKEND_SECRET n'est plus requis par compose |
| `README.md` | Section Docker enrichie (`docker compose ps` healthy, récap sécurité) |

## D. Sécurisation — vérifications

- Images **officielles** uniquement (node/postgres/nginx), tags épinglés en majeure/mineure ; pour un
  pinning au digest exact sur le serveur : `docker inspect --format '{{index .RepoDigests 0}}' <image>`.
- **Utilisateurs non-root** (`USER node`) dans les deux Dockerfile ✔ ; aucune occurrence de
  `privileged: true` ni de montage `/var/run/docker.sock` (grep vérifié) ✔.
- Base PostgreSQL : `ports: []` → non exposée au réseau hôte ✔. Ports publiés : 80/443 (nginx),
  3000/3001 conservés pour dev/debug — à retirer si nginx est le seul point d'entrée en production.
- Secrets : variables d'environnement + `.env` gitignoré ; gardes-fou `:?required` conservés là où ils sont
  réellement consommés ✔.
- Healthchecks sur les 4 services + politiques de redémarrage `unless-stopped` (crash ET reboot serveur) ✔.

## E. Tests — exécutés ici vs runbook SERVEUR

**Exécutés dans l'environnement d'analyse (sans Docker, application native)** :
- Validation YAML du compose ✔ ; limites/healthchecks/restart vérifiés par script ✔
- Backend : tsc = 0 erreur, build OK, jest enveloppes **14/14**, smoke test API réel sur PostgreSQL local ✔
- Frontend : `next build` complet OK (dont la route `/envelopes`) ✔
- **Régression E2E complète : 66 réussites / 0 échecs** sur base neuve ✔

**Runbook §E à exécuter sur le serveur Docker** :
```bash
docker compose build --no-cache                 # 1. construction complète
docker compose up -d && docker compose ps      # 2-3. démarrage + healthchecks (attendre healthy)
docker compose logs --tail=50 backend frontend nginx   # 4. logs propres attendus
docker compose exec db psql -U monbudget -d mon_budget -c "SELECT 1"  # 6. connexion DB interne
docker compose exec backend npx prisma db push --skip-generate        # 7. schéma (1er run / après changement)
docker stop frontend && docker start frontend   # 8-9. persistance + redémarrage (pgdata intact)
bash scripts/backup.sh                          # 10. sauvegarde chiffrée ; restore via scripts/restore.sh
```
Reconstruction complète = aucune perte de données (les images ne touchent jamais le volume `pgdata`).

## F. Nettoyage hôte — procédure sûre (serveur uniquement)

**Étape 1 — inventaire LECTURE SEULE** :
```bash
docker ps -a ; docker images ; docker network ls ; docker volume ls ; docker system df -v
```
**Étape 2 — suppressions ciblées après revue + sauvegarde si données concernées** :
```bash
docker builder prune -f   # cache de build (sans risque)
docker image prune -f     # images orphelins (<none>)
# INTERDITS (§F) : docker system prune -a --volumes, docker volume prune aveugle,
# docker volume rm sur pgdata sans vérification du contenu (DONNÉES FINANCIÈRES — PROTEGÉES).
```

## H. Récapitulatif final

- Inventaires avant/après : §A/§B ci-dessus
- Conteneurs/réseaux/volumes supprimés : **aucun** (rien d'obsolète ; `pgdata` protégé)
- Fichiers modifiés : §C (6 fichiers + ce rapport)
- Vulnérabilités détectées & corrigées : devDeps dans l'image finale, `.env` non exclu du contexte
  frontend, secret factice JWT_SECRET, absence de restart policy/healthchecks/limites → tous corrigés
- Résultats tests : §E (66/66 E2E ici ; runbook conteneurs fourni pour le serveur)
- Espace disque récupéré : non mesurable ici (pas de démon Docker) → `docker system df -v` avant/après
  sur le serveur fournira la mesure

## Conclusion
L'infrastructure Docker du dépôt est durcie, cohérente et documentée. Tout ce qui est vérifiable statiquement
et au niveau applicatif l'a été ; les tests de conteneurs exigent le démon Docker du serveur cible et sont
fournis sous forme de runbook prêt à exécuter. Aucune donnée financière n'a été touchée.
