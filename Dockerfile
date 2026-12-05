
FROM node:22.12.0-bookworm-slim AS build

WORKDIR /app

# Copy package manifests first for better Docker layer caching
COPY src/client/package.json src/client/package-lock.json ./src/client/
COPY src/server/package.json src/server/package-lock.json ./src/server/

# Install exact locked dependencies
RUN cd src/client && npm ci
RUN cd src/server && npm ci

# Copy application source
COPY src ./src

# Build frontend and backend
RUN cd src/client && npm run build
RUN cd src/server && npm run build


FROM node:22.12.0-bookworm-slim AS production

WORKDIR /app/src/server

COPY src/server/package.json src/server/package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/src/server/dist ./dist
COPY --from=build /app/src/client/dist /app/client-dist

ENV NODE_ENV=production
ENV STATIC_DIR=/app/client-dist
ENV PORT=5001

EXPOSE 5001

CMD ["sh", "-c", "node dist/scripts/seedSamples.js && node dist/server.js"]
