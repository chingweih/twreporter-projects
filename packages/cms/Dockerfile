# syntax=docker/dockerfile:1

FROM node:22.23.1-slim AS base

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV SKIP_BUILD_DEPS=1

WORKDIR /app

COPY package.json ./

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable

FROM base AS build

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches patches
COPY packages/annotation/package.json packages/annotation/package.json
COPY packages/cms/package.json packages/cms/package.json

RUN pnpm install --frozen-lockfile --filter @data-reporter/graphics-cms...

COPY packages/annotation packages/annotation
COPY packages/cms packages/cms

ENV SKIP_ENV_VALIDATION=1

RUN pnpm --filter @data-reporter/graphics-cms build

FROM base AS production-deps

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches patches
COPY packages/annotation/package.json packages/annotation/package.json
COPY packages/cms/package.json packages/cms/package.json

RUN pnpm install --frozen-lockfile --prod --filter @data-reporter/graphics-cms...

FROM base AS runner

ENV HOST=0.0.0.0
ENV PORT=3000
ENV NODE_ENV=production

COPY --from=production-deps /app/node_modules node_modules
COPY --from=production-deps /app/packages/cms/node_modules packages/cms/node_modules
COPY --from=production-deps /app/packages/annotation/node_modules packages/annotation/node_modules
COPY packages/annotation packages/annotation
COPY packages/cms packages/cms
COPY --from=build /app/packages/cms/.keystone packages/cms/.keystone

RUN chmod +x packages/cms/run.sh

WORKDIR /app/packages/cms

EXPOSE 3000

CMD ["./run.sh"]
