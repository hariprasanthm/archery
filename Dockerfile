# ArcheryVerse — single-container build: the API serves the built PWA on one origin.
FROM node:22-alpine AS build
WORKDIR /app
# never download the embedded mongod binary inside images (compose provides MongoDB)
ENV MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
RUN npm run build --workspace client

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=4000 MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --workspace server --include-workspace-root=false && npm cache clean --force
COPY server server
COPY --from=build /app/client/dist client/dist
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:4000/api/health || exit 1
CMD ["npx", "tsx", "server/src/index.ts"]
