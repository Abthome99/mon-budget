# Backend NestJS - build multi-stage + image finale slim sans dev dependencies.
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npx prisma generate && npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Le schéma est nécessaire au runtime pour prisma db push / migrate deploy.
COPY --from=build /app/prisma ./prisma
COPY package*.json ./
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
