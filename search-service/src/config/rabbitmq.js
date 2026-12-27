const amqp   = require('amqplib');
const { indexPost, removePost } = require('./elasticsearch');
const logger = require('../utils/logger');

const EXCHANGE = process.env.RABBITMQ_EXCHANGE || 'inkspace_events';
const QUEUE    = process.env.RABBITMQ_QUEUE    || 'search_service_queue';

const channelRef = { current: null };

async function startConsumer() {
  try {
    const conn    = await amqp.connect(
      process.env.RABBITMQ_URL || 'amqp://inkspace:inkspace_secret@localhost:5673'
    );
    const channel = await conn.createChannel();
    channelRef.current = channel;

    await channel.assertExchange(EXCHANGE, 'topic', { durable: true });
    const q = await channel.assertQueue(QUEUE, { durable: true });

    await channel.bindQueue(q.queue, EXCHANGE, 'post.updated');
    await channel.bindQueue(q.queue, EXCHANGE, 'post.published');
    await channel.bindQueue(q.queue, EXCHANGE, 'post.unpublished');
    await channel.bindQueue(q.queue, EXCHANGE, 'post.deleted');

    channel.prefetch(5);
    logger.info('RabbitMQ consumer started. Listening for post events...');

    channel.consume(q.queue, async (msg) => {
      if (!msg) return;
      try {
        const { routingKey, payload } = JSON.parse(msg.content.toString());
        logger.debug('Event received:', { routingKey, postId: payload.postId });

        switch (routingKey) {
          case 'post.updated':
          case 'post.published':   await indexPost(payload);         break;
          case 'post.unpublished':
          case 'post.deleted':     await removePost(payload.postId); break;
          default: logger.warn('Unknown event:', routingKey);
        }

        channel.ack(msg);
      } catch (err) {
        logger.error('Failed to process event:', err);
        channel.nack(msg, false, false);
      }
    });

    conn.on('error', (err) => {
      logger.error('RabbitMQ error:', err.message);
      channelRef.current = null;
      setTimeout(startConsumer, 5000);
    });
    conn.on('close', () => {
      logger.warn('RabbitMQ closed. Retrying in 5s...');
      channelRef.current = null;
      setTimeout(startConsumer, 5000);
    });

  } catch (err) {
    logger.warn('Could not connect to RabbitMQ, retrying in 5s:', err.message);
    setTimeout(startConsumer, 5000);
  }
}

function getChannel() { return channelRef; }

module.exports = { startConsumer, getChannel };
