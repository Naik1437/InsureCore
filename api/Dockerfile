FROM node:22-bookworm-slim
WORKDIR /app
COPY api/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY --chown=node:node api/ ./
COPY --chown=node:node db/ ./db/
USER node
CMD ["node","server.mjs"]
