# Frontend Next.js - build statique/standalone servi par nginx (section 12.2).
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
# npm install (pas npm ci) : pas de lock file dans le dépôt (cf. Dockerfile backend).
RUN npm install --no-audit --no-fund
COPY . .
ENV BACKEND_URL=http://backend:3001
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
