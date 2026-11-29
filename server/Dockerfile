# PriceParity API. Built and run by docker-compose.yml at the repository root.
FROM node:24-slim

WORKDIR /app

# Install dependencies first so they are cached between code changes. tsx, which runs the
# TypeScript server, is a dev dependency, so dev dependencies are included. The test-only
# MongoDB download (mongodb-memory-server) is skipped, since the container uses real MongoDB.
COPY package.json package-lock.json ./
RUN MONGOMS_DISABLE_POSTINSTALL=1 npm ci --no-audit --no-fund && npm cache clean --force

COPY tsconfig.json ./
COPY src ./src

ENV NODE_ENV=production
EXPOSE 5000

# Run as the unprivileged user the Node image provides.
USER node
CMD ["npm", "start"]
