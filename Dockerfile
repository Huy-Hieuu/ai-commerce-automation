# `app`: one image for the API and the worker; compose picks the entrypoint.
FROM node:22.21-bookworm-slim AS app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates chromium \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@10.18.0 --activate

WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile

ENV NODE_ENV=production
ENV HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium
ENV HYPERFRAMES_NO_TELEMETRY=1

# `web`: the console, built once and served by nginx, which also proxies /api to the API.
FROM app AS web-build
RUN pnpm --filter @aca/web build

FROM nginx:1.29-alpine AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
