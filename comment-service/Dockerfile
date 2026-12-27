FROM node:22-alpine
WORKDIR /app
COPY comment-service/package*.json ./
RUN npm ci --omit=dev
COPY shared /shared
COPY comment-service/src ./src
EXPOSE 3003
CMD ["node", "src/index.js"]
