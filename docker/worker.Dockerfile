FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS pruner
WORKDIR /app
RUN npm install -g turbo@^2.11.0
COPY . .
RUN turbo prune @builder/worker --docker

FROM base AS builder
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile || pnpm install
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo build --filter=@builder/worker

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup --system --gid 1001 worker && adduser --system --uid 1001 worker
COPY --from=builder --chown=worker:worker /app ./

USER worker
CMD ["node", "apps/worker/dist/index.js"]
