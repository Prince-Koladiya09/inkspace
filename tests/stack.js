// Only runs against the disposable compose.check.yml project.
const assert = require('node:assert/strict');
const {setTimeout: sleep} = require('node:timers/promises');
const origin = 'http://127.0.0.1:18080';
let token;
async function request(path, method='GET', payload) {
  const multipart = payload instanceof FormData;
  const response = await fetch(origin + path, {
    method, signal:AbortSignal.timeout(20000),
    headers: { ...(token && {authorization:'Bearer '+token}),
      ...(!multipart && payload && {'content-type':'application/json'}) },
    body: multipart ? payload : JSON.stringify(payload)
  });
  const data = await response.text();
  assert.ok(response.ok && response.status !== 207, path + ' ' + response.status + ' ' + data.slice(0,200));
  return data && JSON.parse(data);
}

async function eventually(check) {
  let error;
  for (let i=0;i<60;i++) {
    try { if (await check()) return; } catch (err) { error=err; }
    await sleep(2000);
  }
  throw error || Error('Condition timed out');
}

async function main() {
  if (process.argv.includes('--load')) {
    const samples = [];
    await Promise.all(Array.from({length:8}, async () => {
      for (let i=0;i<10;i++) {
        const start = performance.now();
        await request('/api/posts');
        samples.push(performance.now()-start);
      }
    }));
    console.log('80 reads, p95 milliseconds',samples.sort((a,b)=>a-b)[75]);
    return;
  }
  const recovery = process.argv.includes('--recover');
  if (!recovery) await eventually(()=>request('/health/all'));
  token = (await request('/api/auth/login','POST',{email:'admin@inkspace.com',password:'Admin@123456'})).data.accessToken;
  const form = new FormData();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  form.append('file',new Blob([png],{type:'image/png'}),'cover.png');
  const media = (await request('/api/media/upload','POST',form)).data;
  const title = 'Check'+Date.now();
  const body = 'Article text '.repeat(1200).trim();
  const post = (await request('/api/v1/posts','POST',{title,body,coverImageUrl:media.url})).data.post;
  const id = post._id;
  assert.equal((await request('/api/posts/id/'+id)).data.post.body,body);
  await request('/api/posts/'+id,'PATCH',{status:'published'});
  if (recovery) {
    if (process.env.COMPOSE_PROJECT_NAME !== 'inkspace-check') throw Error('Check project required');
    require('node:child_process').execFileSync('docker',['compose','start','rabbitmq'],{stdio:'inherit'});
  }
  await request('/api/library/'+id+'/bookmark','PUT',{active:true});
  assert.equal((await request('/api/library/feed/bookmark')).posts[0]._id,id);
  await request('/api/comments','POST',{postId:id,body:'Integration check'});
  await eventually(async()=> (await request('/api/posts/'+post.slug)).data.post.commentCount === 1);
  const indexed = async () => (await request('/api/search?q='+title)).data.hits.some(h=>h.postId===id);
  await eventually(indexed);
  const page = await fetch('http://127.0.0.1:13000/post/'+post.slug);
  assert.ok(page.ok && (await page.text()).includes(title));
  await request('/api/posts/'+id,'DELETE');
  await eventually(async()=>!(await indexed()));
  await request('/api/media','DELETE',{key:media.key});
  console.log('Full article lifecycle passed');
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
