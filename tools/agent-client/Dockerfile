FROM oven/bun:1.3.9 AS base

WORKDIR /app

# Copy workspace root config
COPY package.json bun.lock ./

# Copy shared packages
COPY shared/types/package.json shared/types/
COPY shared/types/src/ shared/types/src/
COPY shared/config/package.json shared/config/
COPY shared/config/src/ shared/config/src/

# Copy agent-client package
COPY tools/agent-client/package.json tools/agent-client/
COPY tools/agent-client/src/ tools/agent-client/src/

# Install dependencies
RUN bun install --frozen-lockfile

# Expose agent-client port
EXPOSE 4003

# Run the service
CMD ["bun", "run", "tools/agent-client/src/index.ts"]
