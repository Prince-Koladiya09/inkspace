// Run from the check stack's auth container so Mailpit stays on the private network.
const assert = require('node:assert/strict');
const root = 'http://api-gateway:8080/api/auth/';
const login = { email:'reader'+Date.now()+'@example.com', password:'Check123456' };

async function send(path, body, token) {
  const response = await fetch(root + path, {
    method:'POST', body:JSON.stringify(body),
    headers:{'Content-Type':'application/json',...(token && {authorization:'Bearer '+token})}
  });
  assert.ok(response.ok, path+' failed: '+response.status);
  return response;
}
async function mailToken(purpose) {
  const inbox = 'http://mailpit:8025/api/v1/';
  for (let i=0;i<20;i++) {
    const {messages} = await (await fetch(inbox+'messages')).json();
    for (const item of messages.filter(m=>m.To[0].Address===login.email)) {
      const mail = await (await fetch(inbox+'message/'+item.ID)).json();
      const token = mail.Text.split('#'+purpose+'=')[1]?.trim();
      if (token) return token;
    }
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  throw Error('Email missing for '+purpose);
}

async function main() {
  await send('register',{ ...login,username:'reader'+Date.now(),fullName:'Test Reader' });
  const user = (await (await send('login',login)).json()).data;
  await send('account/verify',{},user.accessToken);
  await send('account/confirm',{purpose:'verify',token:await mailToken('verify')});
  await send('account/reset',{email:login.email});
  login.password = 'NewPassword123';
  await send('account/confirm',{purpose:'reset',token:await mailToken('reset'),password:login.password});
  const updated = (await (await send('login',login)).json()).data;
  assert.equal(updated.user.is_verified,true);
  console.log('Account verification and password reset passed');
}
main().catch(err=>{ console.error(err.message);process.exitCode=1; });
