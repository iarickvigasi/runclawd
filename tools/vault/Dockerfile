FROM oven/bun:1.3.9 AS base

WORKDIR /app

# Copy workspace root config
COPY package.json bun.lock ./

# Copy shared packages
COPY shared/types/package.json shared/types/
COPY shared/types/src shared/types/src/
COPY shared/config/package.json shared/config/
COPY shared/config/src shared/config/src/

# Copy vault tool
COPY tools/vault/package.json tools/vault/
COPY tools/vault/src tools/vault/src/

# Install dependencies
RUN bun install --frozen-lockfile --production

EXPOSE 4002

WORKDIR /app/tools/vault

CMD ["bun", "run", "src/index.ts"]
