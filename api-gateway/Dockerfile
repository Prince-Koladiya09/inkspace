FROM node:22-alpine
WORKDIR /app
COPY api-gateway/package*.json ./
RUN npm ci --omit=dev
COPY shared/package*.json /shared/
RUN npm --prefix /shared ci --omit=dev
COPY shared /shared
COPY api-gateway/src ./src
EXPOSE 8080
CMD ["node", "src/index.js"]
