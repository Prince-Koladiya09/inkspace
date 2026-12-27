FROM node:22-alpine
RUN apk add --no-cache vips-dev python3 make g++
WORKDIR /app
COPY media-service/package*.json ./
RUN npm ci --omit=dev
COPY shared/package*.json /shared/
RUN npm --prefix /shared ci --omit=dev
COPY shared /shared
COPY media-service/src ./src
EXPOSE 3004
CMD ["node", "src/index.js"]