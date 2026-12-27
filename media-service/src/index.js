require('dotenv').config();
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });

const app    = require('./app');
const { ensureBucketExists, s3Client, BUCKET } = require('./config/s3');
const logger = require('./utils/logger');
const { registerGracefulShutdown } = require('./utils/gracefulShutdown');
const { mountHealthRoutes, checks } = require('./utils/healthCheck');

const PORT = process.env.PORT || 3004;

async function startServer() {
  try {
    await ensureBucketExists();

    mountHealthRoutes(app.locals.probes, 'media-service', {
      minio_s3: () => checks.s3Check(s3Client, BUCKET),
    });

    const server = app.listen(PORT, () => {
      logger.info(`Media Service running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    // S3 client is stateless — no explicit close needed
    registerGracefulShutdown(server, 'media-service', []);

  } catch (err) {
    logger.error('Failed to start Media Service:', err);
    process.exit(1);
  }
}

startServer();
