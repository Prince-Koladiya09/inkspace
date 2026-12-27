require('dotenv').config();
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });

const app      = require('./app');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const { connectRabbitMQ, getChannel } = require('./config/rabbitmq');
const logger   = require('./utils/logger');
const { registerGracefulShutdown } = require('./utils/gracefulShutdown');
const { mountHealthRoutes, checks } = require('./utils/healthCheck');

const PORT = process.env.PORT || 3002;

async function startServer() {
  try {
    await connectDB();
    await connectRabbitMQ();
    const schedule = require('../../shared/worker');
    const stopPublishing = schedule(async function publishDue() {
      const Post = require('./models/post.model');
      const due = await Post.find({ status: 'draft', scheduledAt: { $lte: new Date() } }).limit(50);
      for (const post of due) {
        post.status = 'published';
        await post.save(); // optimistic concurrency protects concurrent edits
      }
    }, 15000, logger);
    const stopSync = schedule(require('./outbox').flush, 2000, logger);

    // Mount health routes
    mountHealthRoutes(app.locals.probes, 'post-service', {
      mongodb:  () => checks.mongoCheck(mongoose),
      rabbitmq: () => checks.rabbitmqCheck(getChannel()),
    });

    const server = app.listen(PORT, () => {
      logger.info(`Post Service running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    registerGracefulShutdown(server, 'post-service', [
      { name: 'Scheduler', fn: stopPublishing },
      { name: 'Index sync', fn: stopSync },
      { name: 'MongoDB connection', fn: () => mongoose.connection.close() },
    ]);

  } catch (err) {
    logger.error('Failed to start Post Service:', err);
    process.exit(1);
  }
}

startServer();
