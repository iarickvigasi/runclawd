FROM oven/bun:1.3.9

WORKDIR /app

# Copy workspace root for dependency resolution
COPY package.json bun.lock ./

# Copy shared packages (depended on by provisioner)
COPY shared/types/package.json shared/types/
COPY shared/types/src/ shared/types/src/
COPY shared/config/package.json shared/config/
COPY shared/config/src/ shared/config/src/

# Copy provisioner package
COPY tools/provisioner/package.json tools/provisioner/
COPY tools/provisioner/src/ tools/provisioner/src/

# Install dependencies
RUN bun install --frozen-lockfile

EXPOSE 4001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:4001/health || exit 1

CMD ["bun", "run", "tools/provisioner/src/index.ts"]
