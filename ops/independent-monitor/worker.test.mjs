import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import worker,{editionClock,canonical,inspect,processTick} from './worker.mjs';
globalThis.crypto ||= webcrypto;
const now=new Date('2026-11-20T02:00:00Z');
const row={id:'one',rank:1,date:'2026-11-20',title:'Verified item',verified:true};
const meta={date:row.date,top3Ids:[row.id]};
const live=[{id:'live',summary:'correct facts',active:true,verified:true,publishedAt:'2026-11-19T22:00:00Z'}];
async function fixture(tamper=''){
 const files={'data/latest.js':'window.AISON_NEWS = '+JSON.stringify([row])+';',
 'data/editorial.js':'window.AISON_EDITORIAL = '+JSON.stringify(meta)+';',
 'index.html':'home','daily.html':'daily'};
 const artifacts={};for(const [name,text]of Object.entries(files))artifacts[name]=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const receipt={editionDate:row.date,storyCount:1,top3Ids:meta.top3Ids,commitSha:'a'.repeat(40),artifacts};
 const urls=new Map(Object.entries(files).map(([p,v])=>['https://aison.hk/'+p,v]));
 urls.set('https://aison.hk/',tamper==='root'?'stale root':files['index.html']);
 urls.set('https://aison.hk/data/publication.json',JSON.stringify(receipt));
 urls.set('https://aison.hk/data/live.js','window.AISON_LIVE = '+JSON.stringify(tamper==='live'?[{...live[0],summary:'old facts'}]:live)+';');
 const root='https://raw.githubusercontent.com/palyuepal/aison-news/main/content/';
 urls.set(root+'daily/'+row.date+'.json',JSON.stringify([row]));urls.set(root+'editorial/'+row.date+'.json',JSON.stringify(meta));urls.set(root+'live.json',JSON.stringify(live));
 if(tamper==='html')urls.set('https://aison.hk/index.html','outdated');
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
test('reject outdated HTML and LIVE corrections',async()=>{
 for(const variant of ['html','live','root'])assert.equal((await inspect(now,await fixture(variant))).state,'failed');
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

test('hash failure retries at 5/10/15 minutes; no 6h repeat; one 12h reminder and recovery',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'};const events=[];
 const bad=await fixture('html');const good=await fixture();
 const notify=async(s,recovery)=>{events.push(recovery?'recovered':'failed');return true};
 for(let i=0;i<4;i++){await processTick(env,new Date(+now+i*300000),bad,notify);assert.equal(events.length,i===3?1:0);}
 await processTick(env,new Date(+now+6*3600000+900000),bad,notify);assert.equal(events.length,1);
 await processTick(env,new Date(+now+12*3600000+900000),bad,notify);assert.equal(events.length,2);
 await processTick(env,new Date(+now+12*3600000+1200000),good,notify);
 await processTick(env,new Date(+now+12*3600000+1500000),good,notify);
 assert.deepEqual(events,['failed','failed','recovered']);
});
test('failed initial alert delivery retries on next observation',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'};const bad=await fixture('live');
 await processTick(env,now,bad);
 await assert.rejects(processTick(env,new Date(+now+300000),bad,async()=>{throw Error('mail unavailable')}));
 let sent=0;await processTick(env,new Date(+now+600000),bad,async()=>{sent++;return true});assert.equal(sent,1);
});
test('DAILY failure does not mask overdue LIVE',async()=>{
 const state=await inspect(new Date('2026-11-20T23:59:00Z'),await fixture('html'));
 assert.ok(state.errors.some(x=>x.includes('Public hash mismatch')));
 assert.ok(state.errors.some(x=>x.includes('LIVE editorial freshness overdue')));
});

test('ordinary URL stale despite fresh query is rejected',async()=>{
 const good=await fixture();const fetcher=async url=>url==='https://aison.hk/'?new Response('stale ordinary home'):good(url);
 const state=await inspect(now,fetcher);assert.equal(state.state,'failed');assert.ok(state.errors.some(e=>e.startsWith('ordinary: Public hash mismatch')));
});
test('new LIVE incident alerts independently during hash cooldown',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'},events=[];
 const bad=await fixture('html'),liveBad=await fixture('live');
 const both=async url=>url.startsWith('https://aison.hk/data/live.js')?liveBad(url):bad(url);
 const notify=async(s,recovery)=>{events.push([recovery,s.notificationKeys]);return true};
 for(let i=0;i<4;i++)await processTick(env,new Date(+now+i*300000),bad,notify);
 await processTick(env,new Date(+now+1200000),both,notify);
 await processTick(env,new Date(+now+1500000),both,notify);
 assert.deepEqual(events,[[false,['hash']],[false,['live-integrity']]]);
});
test('alternating errors trigger an alert within overall deadline',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'},events=[];
 const bad=await fixture('html'),offline=async()=>{throw Error('offline')};
 const notify=async(s,recovery)=>{events.push([recovery,s.notificationKeys]);return true};
 for(let i=0;i<4;i++)await processTick(env,new Date(+now+i*300000),i%2?offline:bad,notify);
 assert.ok(events.some(([recovery])=>!recovery));
});
test('independent recovery does not claim another failed scope healthy',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'},events=[];
 const bad=await fixture('html'),liveBad=await fixture('live');
 const both=async url=>url.startsWith('https://aison.hk/data/live.js')?liveBad(url):bad(url);
 const notify=async(s,recovery)=>{events.push([recovery,s.notificationKeys]);return true};
 for(let i=0;i<4;i++)await processTick(env,new Date(+now+i*300000),both,notify);
 const state=await processTick(env,new Date(+now+1200000),liveBad,notify);
 assert.equal(state.state,'failed');assert.ok(events.some(([recovery,keys])=>recovery&&keys.includes('hash')));
 assert.ok(state.incidents['live-integrity'].open);
});
test('failed or skipped verification never sends false recovery',async()=>{
 const env={MONITOR_STATE:kv(),ALERT_TO:'configured'},events=[];
 const bad=await fixture('html'),notify=async(s,recovery)=>{events.push(recovery);return true};
 for(let i=0;i<4;i++)await processTick(env,new Date(+now+i*300000),bad,notify);
 await processTick(env,new Date(+now+1200000),async()=>{throw Error('offline')},notify);
 assert.equal(events.includes(true),false);
});

test('LIVE source overdue remains visible while public LIVE differs',async()=>{
 const state=await inspect(new Date('2026-11-20T23:59:00Z'),await fixture('live'));
 assert.equal(state.observations['live-integrity'].failed,true);
 assert.equal(state.observations['live-freshness'].failed,true);
});
test('healthy site with failed alert delivery is not HTTP 200',async()=>{
 const env={MONITOR_STATE:kv()};
 await env.MONITOR_STATE.put('status',JSON.stringify({state:'healthy',checkedAt:new Date().toISOString(),alertState:'delivery-failed'}));
 assert.equal((await worker.fetch(new Request('https://watch/health'),env)).status,503);
});
