FROM node:22-alpine
WORKDIR /app
COPY comment-service/package*.json ./
RUN npm ci --omit=dev
COPY shared/package*.json /shared/
RUN npm --prefix /shared ci --omit=dev
COPY shared /shared
COPY comment-service/src ./src
EXPOSE 3003
CMD ["sh", "-c", "node src/config/migrate.js && exec node src/index.js"]
