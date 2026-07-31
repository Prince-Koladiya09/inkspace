FROM node:22-alpine
RUN apk add --no-cache vips-dev python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 3004
CMD ["node", "src/index.js"]