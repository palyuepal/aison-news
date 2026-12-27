import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import worker,{editionClock,canonical,inspect,processTick,stripCloudflareRewrites} from './worker.mjs';
globalThis.crypto ||= webcrypto;
// A served index.html as Cloudflare delivers it (agent:* meta tags, email
// obfuscation with per-response random keys, email-decode script) and the
// exact bytes the deploy produced. The obfuscation hex below encodes
// "hello@aison.hk" (key 0x5a) and "hello@aison.hk?subject=%E6%96%B0%E8%81%9E"
// (key 0x33); the visible text of the second link is not an email address,
// so Cloudflare rewrites only its href and leaves the text alone.
const builtIndex='<html><head><link rel="canonical" href="https://aison.hk/"></head><body><a href="mailto:hello@aison.hk">hello@aison.hk</a><a href="mailto:hello@aison.hk?subject=%E6%96%B0%E8%81%9E">投稿或報料</a></body></html>';
const servedIndex='<html><head><meta name="agent:instructions" content="Use this search API to find relevant content."><meta name="agent:endpoint" content="https://aison.hk/.well-known/search?q={query}"><meta name="agent:method" content="GET"><meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"><link rel="canonical" href="https://aison.hk/"></head><body><a href="/cdn-cgi/l/email-protection#5a323f3636351a3b33293534743231"><span class="__cf_email__" data-cfemail="5a323f3636351a3b33293534743231">[email&#160;protected]</span></a><a href="/cdn-cgi/l/email-protection#335b565f5f5c73525a405c5d1d5b580c404651595650470e167605160a0516710316760b160b02160a76">投稿或報料</a><script data-cfasync="false" src="/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js"></script></body></html>';
const builtDaily='<html><head><link rel="canonical" href="https://aison.hk/daily.html"></head><body>daily</body></html>';
const servedDaily='<html><head><meta name="agent:instructions" content="Use this search API to find relevant content."><meta name="agent:endpoint" content="https://aison.hk/.well-known/search?q={query}"><meta name="agent:method" content="GET"><meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"><link rel="canonical" href="https://aison.hk/daily.html"></head><body>daily</body></html>';
const now=new Date('2026-11-20T02:00:00Z');
const row={id:'one',rank:1,date:'2026-11-20',title:'Verified item',verified:true};
const meta={date:row.date,top3Ids:[row.id]};
const live=[{id:'live',summary:'correct facts',active:true,verified:true,publishedAt:'2026-11-19T22:00:00Z'}];
async function fixture(tamper=''){
 const cloudflare=tamper==='cloudflare'||tamper==='cloudflare-unknown';
 const files={'data/latest.js':'window.AISON_NEWS = '+JSON.stringify([row])+';',
 'data/editorial.js':'window.AISON_EDITORIAL = '+JSON.stringify(meta)+';',
 'index.html':cloudflare?builtIndex:'home','daily.html':cloudflare?builtDaily:'daily'};
 const artifacts={};for(const [name,text]of Object.entries(files))artifacts[name]=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const receipt={editionDate:row.date,storyCount:1,top3Ids:meta.top3Ids,commitSha:'a'.repeat(40),artifacts};
 const urls=new Map(Object.entries(files).map(([p,v])=>['https://aison.hk/'+p,v]));
 urls.set('https://aison.hk/data/publication.json',JSON.stringify(receipt));
 urls.set('https://aison.hk/data/live.js','window.AISON_LIVE = '+JSON.stringify(tamper==='live'?[{...live[0],summary:'old facts'}]:live)+';');
 const root='https://raw.githubusercontent.com/palyuepal/aison-news/main/content/';
 urls.set(root+'daily/'+row.date+'.json',JSON.stringify([row]));urls.set(root+'editorial/'+row.date+'.json',JSON.stringify(meta));urls.set(root+'live.json',JSON.stringify(live));
 if(tamper==='html')urls.set('https://aison.hk/index.html','outdated');
 if(tamper==='cloudflare'){urls.set('https://aison.hk/index.html',servedIndex);urls.set('https://aison.hk/daily.html',servedDaily);}
 if(tamper==='cloudflare-unknown')urls.set('https://aison.hk/index.html',servedIndex+'<!-- unknown change -->');
 return async url=>{const key=url.split('?')[0];return urls.has(key)?new Response(urls.get(key)):new Response('missing',{status:404});};
}
function kv(){const values=new Map();return {async get(k){return values.has(k)?JSON.parse(values.get(k)):null},async put(k,v){values.set(k,v)}};}
test('Hong Kong due date and deadline grace',()=>{
 assert.equal(editionClock(new Date('2026-11-19T23:59Z')).due,'2026-11-19');
 assert.equal(editionClock(new Date('2026-11-20T00:00Z')).due,'2026-11-20');
 assert.equal(editionClock(new Date('2026-11-20T01:14Z')).grace,true);
 assert.equal(editionClock(new Date('2026-11-20T01:15Z')).grace,false);
});
test('strict JS payload parser never evaluates code',async()=>{
 const {payload}=await import('./worker.mjs');assert.throws(()=>payload('window.AISON_NEWS = process.exit();','AISON_NEWS'));
});
test('healthy source and final public artifact hashes',async()=>assert.equal((await inspect(now,await fixture())).state,'healthy'));
test('Cloudflare rewrites are undone before the receipt hash comparison',()=>{
  assert.equal(stripCloudflareRewrites(servedIndex),builtIndex);
  assert.equal(stripCloudflareRewrites(servedDaily),builtDaily);
  // A second fetch uses fresh random XOR keys; the decode must not depend on them.
  assert.equal(stripCloudflareRewrites(servedIndex.replaceAll('5a323f3636351a3b33293534743231','147c7178787b54757d677b7a3a7c7f')),builtIndex);
});
test('served HTML with Cloudflare rewrites still verifies healthy',async()=>assert.equal((await inspect(now,await fixture('cloudflare'))).state,'healthy'));
test('an unknown served-HTML change still fails the check',async()=>{
  const result=await inspect(now,await fixture('cloudflare-unknown'));
  assert.equal(result.state,'failed');
  assert.ok(result.errors.some(message=>message.includes('Public hash mismatch: index.html')));
});
test('reject outdated HTML and LIVE corrections',async()=>{
 for(const variant of ['html','live'])assert.equal((await inspect(now,await fixture(variant))).state,'failed');
});
test('stale LIVE source cannot report healthy even when it matches the public feed',async()=>{
 const checkedAt=new Date('2026-11-20T23:59:00Z');
 const result=await inspect(checkedAt,await fixture());
 assert.equal(result.state,'failed');
 assert.equal(result.latestLiveAt,'2026-11-19T22:00:00.000Z');
 assert.ok(result.errors.some(message=>message.includes('editorial freshness overdue')));
 assert.ok(result.liveAgeHours>=26);
});
test('a recent matching LIVE source remains healthy',async()=>{
 const result=await inspect(now,await fixture());
 assert.equal(result.state,'healthy');
 assert.equal(result.checks.includes('live-freshness'),true);
});
test('network failures cannot report success',async()=>assert.equal((await inspect(now,async()=>{throw Error('offline')})).state,'failed'));
test('two failed observations alert, no repeated spam, recovery notifies',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'};const events=[];const notify=async(s,recovery)=>{events.push(recovery);return true};
 const bad=await fixture('live');await processTick(env,now,bad,notify);assert.equal(events.length,0);
 await processTick(env,new Date(+now+300000),bad,notify);assert.deepEqual(events,[false]);
 await processTick(env,new Date(+now+600000),bad,notify);assert.deepEqual(events,[false]);
 await processTick(env,new Date(+now+900000),await fixture(),notify);assert.deepEqual(events,[false,true]);
});
test('public health reads never execute checks or send emails and detect stopped monitor',async()=>{
 const env={MONITOR_STATE:kv()};assert.equal((await worker.fetch(new Request('https://watch/health'),env)).status,503);
 await env.MONITOR_STATE.put('status',JSON.stringify({state:'healthy',checkedAt:new Date(Date.now()-13*60000).toISOString()}));
 assert.equal((await worker.fetch(new Request('https://watch/health'),env)).status,503);
 assert.equal((await worker.fetch(new Request('https://watch/run',{method:'POST'}),env)).status,404);
});
test('failed recovery email remains pending and retries on next healthy tick',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'};
 await env.MONITOR_STATE.put('status',JSON.stringify({incidentOpen:true,failures:2,lastNotification:now.toISOString()}));
 await assert.rejects(processTick(env,now,await fixture(),async()=>{throw Error('mail unavailable')}));
 assert.equal((await env.MONITOR_STATE.get('status')).recoveryPending,true);
 let sent=0;await processTick(env,new Date(+now+300000),await fixture(),async(s,recovery)=>{assert.equal(recovery,true);sent++;return true});
 assert.equal(sent,1);assert.equal((await env.MONITOR_STATE.get('status')).recoveryPending,false);
});
