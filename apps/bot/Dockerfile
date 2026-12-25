# Multi-stage Dockerfile for running @campus-qa/bot (Temp Voice + Gateway) 24/7
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages ./packages
COPY apps/bot ./apps/bot

RUN corepack pnpm install --frozen-lockfile --filter @campus-qa/bot...
RUN corepack pnpm --filter @campus-qa/bot... build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable

COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/bot ./apps/bot

CMD ["node", "apps/bot/dist/src/index.js"]
