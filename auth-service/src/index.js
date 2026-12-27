require('dotenv').config();
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });

const app    = require('./app');
const { pool, testConnection } = require('./config/db');
const logger = require('./utils/logger');
const { registerGracefulShutdown } = require('./utils/gracefulShutdown');
const { mountHealthRoutes, checks } = require('./utils/healthCheck');

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    await testConnection();

    // Mount health check routes with DB check
    mountHealthRoutes(app.locals.probes, 'auth-service', {
      postgresql: () => checks.postgresCheck(pool),
    });

    const server = app.listen(PORT, () => {
      logger.info(`Auth Service running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    // Graceful shutdown — close DB pool cleanly
    registerGracefulShutdown(server, 'auth-service', [
      { name: 'PostgreSQL pool', fn: () => pool.end() },
    ]);

  } catch (err) {
    logger.error('Failed to start Auth Service:', err);
    process.exit(1);
  }
}

startServer();
