const { test } = require('node:test');
const assert = require('node:assert/strict');
const { deliver } = require('../post-service/src/outbox');
const Post = require('../post-service/src/models/post.model');
const { consume } = require('../search-service/src/config/rabbitmq');

test('failed delivery leaves the outbox pending', async t => {
  const update = t.mock.method(Post, 'updateOne', async () => {});
  const post = { _id:'p', body:'article', syncVersion:12, status:'published' };
  await assert.rejects(deliver(post, async () => { throw Error('offline'); }));
  assert.equal(update.mock.callCount(), 0);
  await deliver(post, async (key, payload) => assert.equal(payload.body, post.body));
  assert.deepEqual(update.mock.calls[0].arguments[0], { _id:'p', syncVersion:12 });
});

test('dead letter after three retries and acknowledge only after confirmation', async () => {
  for (const attempts of [0,3]) {
    const calls = [];
    const channel = {
      publish(exchange, target, body, opts, done) { calls.push(target); done(); },
      ack() { calls.push('ack'); }
    };
    await consume(channel, { properties:{ headers:{ attempts } }, content:Buffer.from('{}') });
    assert.deepEqual(calls, ['search_service_queue.' + (attempts ? 'dead' : 'retry'), 'ack']);
  }
});
