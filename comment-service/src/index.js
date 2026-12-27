require('dotenv').config();
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });

const app    = require('./app');
const { pool, testConnection } = require('./config/db');
const logger = require('./utils/logger');
const { registerGracefulShutdown } = require('./utils/gracefulShutdown');
const { mountHealthRoutes, checks } = require('./utils/healthCheck');

const PORT = process.env.PORT || 3003;

async function startServer() {
  try {
    await testConnection();
    const stop = require('../../shared/worker')(require('./sync'), 3000, logger);

    mountHealthRoutes(app.locals.probes, 'comment-service', {
      postgresql: () => checks.postgresCheck(pool),
    });

    const server = app.listen(PORT, () => {
      logger.info(`Comment Service running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    registerGracefulShutdown(server, 'comment-service', [
      { name: 'Count sync', fn: stop },
      { name: 'PostgreSQL pool', fn: () => pool.end() },
    ]);

  } catch (err) {
    logger.error('Failed to start Comment Service:', err);
    process.exit(1);
  }
}

startServer();
