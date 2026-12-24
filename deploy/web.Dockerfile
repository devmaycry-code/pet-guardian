FROM node:24-alpine AS build

WORKDIR /site
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Same address as the site, so one image works for any domain.
RUN VITE_API_BASE_URL=/api npm run build

FROM caddy:2-alpine

COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /site/dist /srv/site
