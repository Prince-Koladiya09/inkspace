FROM node:22-alpine
WORKDIR /app
COPY search-service/package*.json ./
RUN npm ci --omit=dev
COPY shared /shared
COPY search-service/src ./src
EXPOSE 3005
CMD ["node", "src/index.js"]