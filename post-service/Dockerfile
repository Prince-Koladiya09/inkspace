FROM node:22-alpine
WORKDIR /app
COPY post-service/package*.json ./
RUN npm ci --omit=dev
COPY shared/package*.json /shared/
RUN npm --prefix /shared ci --omit=dev
COPY shared /shared
COPY post-service/src ./src
EXPOSE 3002
CMD ["node", "src/index.js"]
