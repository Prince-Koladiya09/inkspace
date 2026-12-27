const amqp = require('amqplib');
const logger = require('../utils/logger');
const { connect, confirmed, exchange } = require('../../../shared/broker');
const ref = { current: null };

async function publishEvent(routingKey, payload) {
  if (!ref.current) throw new Error('Waiting for broker');
  const body = Buffer.from(JSON.stringify({ routingKey, payload }));
  await confirmed(ref.current, exchange, routingKey, body);
}

module.exports = {
  connectRabbitMQ: () => connect(amqp, logger, ref),
  publishEvent,
  getChannel: () => ref,
};
