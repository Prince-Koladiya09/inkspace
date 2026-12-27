const amqp = require('amqplib');
const logger = require('../utils/logger');
const { indexPost, removePost } = require('./elasticsearch');
const { connect, queue, dead, confirmed } = require('../../../shared/broker');
const ref = { current: null };

async function consume(channel, msg) {
  if (!msg) return;
  try {
    const { routingKey, payload } = JSON.parse(msg.content.toString());
    if (!payload?.postId) throw new Error('Missing postId');
    if (['post.published','post.updated'].includes(routingKey)) await indexPost(payload);
    else if (['post.deleted','post.unpublished'].includes(routingKey)) {
      await removePost(payload.postId, payload.version);
    } else throw new Error('Unknown event');
  } catch (err) {
    const attempts = Number(msg.properties.headers?.attempts || 0);
    const target = attempts >= 3 ? dead : queue + '.retry';
    logger.warn('Index failed: ' + err.message, { target });
    await confirmed(channel, '', target, msg.content, { headers: { attempts: attempts + 1 } });
  }
  channel.ack(msg);
}

async function setup(channel) {
  await channel.prefetch(1);
  await channel.consume(queue, msg => consume(channel, msg).catch(() => channel.close().catch(() => {})));
}

module.exports = { consume, startConsumer: () => connect(amqp, logger, ref, setup), getChannel: () => ref };
