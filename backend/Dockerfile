FROM node:20-alpine

WORKDIR /app

# Install build deps needed to compile better-sqlite3's native bindings.
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

# Create data/log dirs and hand ownership to a non-root user before
# dropping privileges. Running as root inside a container unnecessarily
# expands blast radius if the app is compromised.
RUN mkdir -p /app/data /app/logs \
    && addgroup -S appgroup \
    && adduser -S appuser -G appgroup \
    && chown -R appuser:appgroup /app

USER appuser

ENV NODE_ENV=production
ENV DB_PATH=/app/data/security_bridge.db

EXPOSE 4000

# Graceful-shutdown support: use exec form so Node receives SIGTERM directly
# (not via a shell wrapper), giving the app a chance to close connections
# cleanly before the container is killed.
CMD ["node", "server.js"]
