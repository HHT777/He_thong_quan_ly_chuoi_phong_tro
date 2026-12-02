FROM node:24.19.0-bookworm-slim
WORKDIR /app
COPY phong-tro-backend/package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node phong-tro-backend/src ./src
COPY --chown=node:node phong-tro-backend/docker-entrypoint.cjs ./
COPY --chown=node:node phong-tro-backend/scripts/demo-seed-image.jpg ./seed/demo-seed-image.jpg
COPY --chown=node:node data2.md ./seed/data2.md
RUN install -d -o node -g node /app/uploads
USER node
EXPOSE 3001
CMD ["node", "docker-entrypoint.cjs"]
