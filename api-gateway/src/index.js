require('dotenv').config();
const app    = require('./app');
const logger = require('./utils/logger');
const { registerGracefulShutdown } = require('./utils/gracefulShutdown');

const PORT = process.env.PORT || 8080;

const server = app.listen(PORT, () => {
  logger.info(`API Gateway running on port ${PORT} [${process.env.NODE_ENV}]`, {
    service: 'api-gateway',
    services: {
      auth:    process.env.AUTH_SERVICE_URL    || 'http://localhost:3001',
      post:    process.env.POST_SERVICE_URL    || 'http://localhost:3002',
      comment: process.env.COMMENT_SERVICE_URL || 'http://localhost:3003',
      media:   process.env.MEDIA_SERVICE_URL   || 'http://localhost:3004',
      search:  process.env.SEARCH_SERVICE_URL  || 'http://localhost:3005',
    },
  });
});

// Graceful shutdown — no cleanup tasks needed in gateway (no DB connection)
registerGracefulShutdown(server, 'api-gateway', []);
