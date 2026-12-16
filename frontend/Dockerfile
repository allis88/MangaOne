# The Next.js website.  docker build ./frontend

# ---------- 1. Install packages ----------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- 2. Build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Where the website forwards /api/... to: the "api" container in docker-compose
ARG API_PROXY_URL=http://api:8080
ENV API_PROXY_URL=$API_PROXY_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- 3. Run (only the built "standalone" server, no dev tools) ----------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000
CMD ["node", "server.js"]
