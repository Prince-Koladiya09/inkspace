const amqp   = require('amqplib');
const logger = require('../utils/logger');

let channel = null;
const channelRef = { current: null }; // ref object for health checks
const EXCHANGE   = process.env.RABBITMQ_EXCHANGE || 'inkspace_events';

async function connectRabbitMQ() {
  try {
    const conn = await amqp.connect(
      process.env.RABBITMQ_URL || 'amqp://inkspace:inkspace_secret@localhost:5673'
    );
    channel = await conn.createChannel();
    channelRef.current = channel;
    await channel.assertExchange(EXCHANGE, 'topic', { durable: true });
    logger.info('RabbitMQ connected, exchange:', EXCHANGE);

    conn.on('error', (err) => {
      logger.error('RabbitMQ connection error:', err);
      channelRef.current = null;
    });
    conn.on('close', () => {
      logger.warn('RabbitMQ closed. Retrying in 5s...');
      channelRef.current = null;
      setTimeout(connectRabbitMQ, 5000);
    });
  } catch (err) {
    logger.warn('RabbitMQ not available, events disabled:', err.message);
  }
}

async function publishEvent(routingKey, payload) {
  if (!channel) {
    logger.warn('RabbitMQ channel not ready, skipping event:', routingKey);
    return;
  }
  try {
    const msg = Buffer.from(JSON.stringify({
      routingKey, payload, timestamp: new Date().toISOString(),
    }));
    channel.publish(EXCHANGE, routingKey, msg, { persistent: true });
    logger.debug('Event published:', routingKey);
  } catch (err) {
    logger.error('Failed to publish event:', err);
  }
}

function getChannel() { return channelRef; }

module.exports = { connectRabbitMQ, publishEvent, getChannel };
