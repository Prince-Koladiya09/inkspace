FROM node:22-alpine

WORKDIR /app

COPY auth-service/package*.json ./
RUN npm ci --omit=dev

COPY shared /shared
COPY auth-service/src ./src

EXPOSE 3001

CMD ["node", "src/index.js"]
