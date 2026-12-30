FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/retouren.db
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY scripts ./scripts
# Ohne dauerhaftes Volume auf /data gehen alle Retouren beim nächsten Deployment verloren.
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
