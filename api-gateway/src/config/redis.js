const Redis = require('ioredis');
const client = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {maxRetriesPerRequest:1,commandTimeout:1500}) : null;
client?.on('error', err => require('../utils/logger').warn('Redis unavailable', {code:err.code}));

// Cache only the public, bounded tag list. Never cache headers or error responses.
async function tags(req,res,next) {
  if (!client || client.status !== 'ready') return next();
  const key = 'inkspace:tags';
  const cached = await client.get(key).catch(()=>null);
  if (cached) return res.type('json').send(cached);
  const chunks = [];
  const original = res.write;
  res.write = function(chunk,...args) {
    chunks.push(Buffer.from(chunk));
    return original.call(this,chunk,...args);
  };
  res.once('finish', () => {
    if (res.statusCode !== 200 || res.getHeader('content-encoding')) return;
    const json = Buffer.concat(chunks).toString();
    try {
      if (JSON.parse(json).success) client.set(key,json,'EX',30).catch(()=>{});
    } catch { /* partial response */ }
  });
  next();
}

module.exports = { client, tags };
