const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
process.env.NODE_ENV = 'test';

async function listen(t, app) {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port;
}

for (const name of ['auth','comment','post','media','search']) {
  test(name + ' routes probes before 404', async t => {
    const app = require('../' + name + '-service/src/app');
    require('../' + name + '-service/src/utils/healthCheck').mountHealthRoutes(app.locals.probes, name);
    const base = await listen(t, app);
    for (const path of ['/live','/ready','/health']) {
      assert.equal((await fetch(base + path)).status, 200);
    }
    assert.equal((await fetch(base + '/missing')).status, 404);
  });
}

test('gateway forwards versioned requests and preserves large bodies', async t => {
  process.env.AUTH_SERVICE_URL = await listen(t, async (req,res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    res.end(JSON.stringify([req.url, body.length]));
  });
  const base = await listen(t, require('../api-gateway/src/app'));
  const body = JSON.stringify({text: 'x'.repeat(20000)});
  const response = await fetch(base + '/api/v1/auth/login?q=1', {
    method: 'POST', headers: {'content-type':'application/json'}, body
  });
  assert.deepEqual(await response.json(), ['/api/auth/login?q=1',body.length]);
});
