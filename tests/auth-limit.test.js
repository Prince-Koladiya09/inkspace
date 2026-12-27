const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const controller = require('../auth-service/src/controllers/auth.controller');

test('session checks and successful logins do not consume failed sign-in attempts', async t => {
  t.mock.method(controller, 'login', (req, res) => res.sendStatus(req.body.password === 'valid' ? 200 : 401));
  const app = require('../auth-service/src/app');
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/auth/';
  const login = (email, password) => fetch(url + 'login', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({email, password})
  });
  const email = 'reader@example.com';
  for (let i = 0; i < 22; i++) {
    assert.equal((await fetch(url + 'me')).status, 401);
    assert.equal((await login(email, 'valid')).status, 200);
  }
  for (let i = 0; i < 20; i++) {
    assert.equal((await login(email, 'invalid')).status, 401);
  }
  const blocked = await login(email, 'invalid');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await login('another@example.com', 'valid')).status, 200);
  assert.equal((await fetch(url + 'me')).status, 401);
});
