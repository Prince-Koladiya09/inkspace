const exchange = process.env.RABBITMQ_EXCHANGE || 'inkspace_events';
const queue = process.env.RABBITMQ_QUEUE || 'search_service_queue';
const dead = queue + '.dead';

async function topology(channel) {
  await channel.assertExchange(exchange, 'topic', { durable: true });
  await channel.assertQueue(queue, { durable: true });
  await channel.assertQueue(dead, { durable: true });
  await channel.assertQueue(queue + '.retry', {
    durable: true, messageTtl: 5000, deadLetterExchange: '', deadLetterRoutingKey: queue
  });
  for (const key of ['published','updated','unpublished','deleted']) {
    await channel.bindQueue(queue, exchange, 'post.' + key);
  }
}

// Reconnect once per lost connection, including startup and channel failures.
function connect(amqp, logger, ref, setup) {
  async function open() {
    let conn;
    let scheduled = false;
    function reconnect() {
      if (scheduled) return;
      scheduled = true;
      ref.current = null;
      conn?.close().catch(() => {});
      setTimeout(open, 5000);
    }
    try {
      conn = await amqp.connect(process.env.RABBITMQ_URL ||
        'amqp://inkspace:inkspace_secret@localhost:5673', { timeout: 5000 });
      conn.on('error', reconnect).on('close', reconnect);
      const channel = await conn.createConfirmChannel();
      channel.on('error', reconnect).on('close', reconnect);
      await topology(channel);
      await setup?.(channel);
      if (!scheduled) ref.current = channel;
    } catch (error) {
      logger.warn('Broker unavailable: ' + error.message);
      reconnect();
    }
  }
  return open();
}

function confirmed(channel, target, key, body, options = {}) {
  return new Promise((resolve, reject) => {
    channel.publish(target, key, body, { persistent: true, ...options },
      error => error ? reject(error) : resolve());
  });
}

module.exports = { exchange, queue, dead, connect, confirmed };
