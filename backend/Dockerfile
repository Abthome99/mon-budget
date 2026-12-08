# Backend NestJS - build multi-stage + image finale slim sans dev dependencies.
# Debian bookworm-slim au lieu de Alpine : le moteur Prisma (linux-musl)
# échoue avec "libssl.so.1.1: No such file or directory" sur Alpine/OpenSSL 3.x.
FROM node:20-bookworm-slim AS build
# Toolchain pour les modules natifs (argon2) si un prébuild binaire n'est pas utilisé.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
# npm install (et non npm ci) : le dépôt ne contient pas de package-lock.json,
# qui doit rester compatible avec le registre npm de la VM de déploiement.
RUN npm install --no-audit --no-fund
COPY prisma ./prisma
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npx prisma generate && npm run build
# Réduction de la surface d'attaque + taille (§D) : on retire devDependencies et caches,
# en conservant le CLI prisma (déplacé dans dependencies pour le `db push` du déploiement).
RUN npm prune --omit=dev && rm -rf /root/.npm /tmp/*

# MÊME base Debian que le builder : les moteurs Prisma téléchargés au build sont glibc,
# pas musl - indispensable pour la cohérence runtime.
FROM node:20-bookworm-slim
# CRITIQUE : sans libssl dans l'image finale, Prisma ne peut pas détecter la version
# d'OpenSSL au runtime et retombe sur un engine absent (PrismaClientInitializationError).
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Le schéma est nécessaire au runtime pour prisma db push / migrate deploy.
COPY --from=build /app/prisma ./prisma
COPY package*.json ./
USER node
EXPOSE 3001
# La sortie de `nest build` est dist/src/... (tsconfig inclut aussi prisma/).
CMD ["node", "dist/src/main.js"]
