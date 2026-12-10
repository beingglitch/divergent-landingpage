# syntax=docker/dockerfile:1.7
#
# This app, built for Divergent's AWS web server (divergent-lms/infra/web).
#   docker build --secret id=env,src=production.env -t app .
#
# The production settings come in as a BuildKit secret, never a layer: Next
# bakes NEXT_PUBLIC_* in at build time.

FROM node:24-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
WORKDIR /repo
COPY . .
RUN npm ci --no-audit --no-fund
# Changes when the settings change, so a new setting is never hidden behind a cached build.
ARG ENV_HASH=""
ENV BUILD_STANDALONE=1
# patch-next-standalone.js: request URLs use the visitor's address behind Caddy.
RUN --mount=type=secret,id=env \
    node -e 'const fs=require("node:fs");if(fs.existsSync("/run/secrets/env"))process.loadEnvFile("/run/secrets/env");require("node:child_process").execSync(process.argv[1],{stdio:"inherit"})' \
      "npm run build" \
 && find .next/standalone -name '.env*' -delete \
 && node scripts/patch-next-standalone.js ".next/standalone" \
 && mkdir -p public

FROM base AS run
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /repo/.next/standalone ./
COPY --from=build --chown=node:node /repo/.next/static ./.next/static
COPY --from=build --chown=node:node /repo/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
