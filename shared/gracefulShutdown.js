module.exports = function createUtility(logger, localRequire) {
/**
 * Graceful shutdown handler
 * Handles SIGTERM (Docker/Kubernetes stop) and SIGINT (Ctrl+C)
 * Gives in-flight requests time to complete before closing
 */



const SHUTDOWN_TIMEOUT = parseInt(process.env.SHUTDOWN_TIMEOUT_MS) || 10000; // 10s

/**
 * Register graceful shutdown for a service
 *
 * @param {object} server       - HTTP server instance (from app.listen)
 * @param {string} serviceName  - name for logging
 * @param {Array}  cleanupTasks - array of { name, fn } cleanup functions
 *
 * Example:
 *   registerGracefulShutdown(server, 'auth-service', [
 *     { name: 'PostgreSQL pool', fn: () => pool.end() },
 *     { name: 'RabbitMQ channel', fn: () => channel.close() },
 *   ]);
 */
function registerGracefulShutdown(server, serviceName, cleanupTasks = []) {
  let isShuttingDown = false;

  async function shutdown(signal) {
    if (isShuttingDown) {
      logger.warn(`${serviceName}: shutdown already in progress, ignoring ${signal}`);
      return;
    }

    isShuttingDown = true;
    logger.info(`${serviceName}: received ${signal} — starting graceful shutdown`, {
      service: serviceName,
      signal,
      timeout: `${SHUTDOWN_TIMEOUT}ms`,
    });

    // Hard kill timeout — if we don't finish in time, force exit
    const forceKill = setTimeout(() => {
      logger.error(`${serviceName}: shutdown timeout (${SHUTDOWN_TIMEOUT}ms) — forcing exit`, {
        service: serviceName,
      });
      process.exit(1);
    }, SHUTDOWN_TIMEOUT);

    forceKill.unref(); // don't keep process alive just for this timer

    try {
      // Step 1 — stop accepting new HTTP connections
      logger.info(`${serviceName}: closing HTTP server (draining in-flight requests)...`);
      await new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      logger.info(`${serviceName}: HTTP server closed`);

      // Step 2 — run all cleanup tasks in order
      for (const task of cleanupTasks) {
        try {
          logger.info(`${serviceName}: closing ${task.name}...`);
          await task.fn();
          logger.info(`${serviceName}: ${task.name} closed`);
        } catch (err) {
          logger.error(`${serviceName}: error closing ${task.name}: ${err.message}`);
          // Continue with other cleanup tasks even if one fails
        }
      }

      clearTimeout(forceKill);
      logger.info(`${serviceName}: graceful shutdown complete ✓`);
      process.exit(0);

    } catch (err) {
      logger.error(`${serviceName}: shutdown error: ${err.message}`);
      clearTimeout(forceKill);
      process.exit(1);
    }
  }

  // Docker sends SIGTERM when stopping a container
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Ctrl+C in terminal
  process.on('SIGINT',  () => shutdown('SIGINT'));

  // Catch unhandled promise rejections — log but don't crash in production
  process.on('unhandledRejection', (reason, promise) => {
    logger.error(`${serviceName}: unhandled promise rejection`, {
      service: serviceName,
      reason:  String(reason),
    });
    if (process.env.NODE_ENV !== 'production') {
      process.exit(1);
    }
  });

  // Catch uncaught exceptions
  process.on('uncaughtException', (err) => {
    logger.error(`${serviceName}: uncaught exception — shutting down`, {
      service: serviceName,
      error:   err.message,
      stack:   err.stack,
    });
    shutdown('uncaughtException');
  });

  logger.info(`${serviceName}: graceful shutdown handlers registered (timeout: ${SHUTDOWN_TIMEOUT}ms)`);
}

return  { registerGracefulShutdown };

};
