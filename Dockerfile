FROM node:22-alpine AS dependencies

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM dependencies AS build

COPY . .
RUN pnpm run build

FROM node:22-alpine AS production

WORKDIR /app
ENV NODE_ENV=prod
ENV PORT=3005
# The process cannot write in /app: the downloads of the seed go here.
ENV SEED_CACHE_DIR=/tmp/seed-cache

RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile

COPY --from=build /app/dist ./dist
COPY --from=build /app/src/config/database/migrations ./migrations
COPY --from=build /app/scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=build /app/scripts/databaseUrl.mjs ./scripts/databaseUrl.mjs
COPY --from=build /app/scripts/catalog-sync.mjs ./scripts/catalog-sync.mjs
COPY --from=build /app/scripts/seed.mjs ./scripts/seed.mjs
COPY --from=build /app/scripts/operator.mjs ./scripts/operator.mjs
COPY --from=build /app/scripts/admin.mjs ./scripts/admin.mjs
COPY --from=build /app/scripts/organization-delete.mjs ./scripts/organization-delete.mjs
COPY --from=build /app/scripts/privacy-export.mjs ./scripts/privacy-export.mjs
COPY --from=build /app/scripts/access-records-export.mjs ./scripts/access-records-export.mjs
COPY --from=build /app/scripts/organization-slug.mjs ./scripts/organization-slug.mjs
COPY --from=build /app/scripts/media-thumbnails.mjs ./scripts/media-thumbnails.mjs
COPY --from=build /app/catalog ./catalog

EXPOSE 3005
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3005)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
USER node
CMD ["node", "dist/main.js"]
