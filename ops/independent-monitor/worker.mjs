// Independent, read-only publication watchdog. Never writes repository content.
const SITE = 'https://aison.hk/';
const RAW = 'https://raw.githubusercontent.com/palyuepal/aison-news/main/';
const ARTIFACTS = ['data/latest.js','data/editorial.js','index.html','daily.html'];
const MAX_BYTES = 1024 * 1024;
// A matching public feed can still be editorially stale. Alert when the newest verified active item is over 24h old.
const MAX_LIVE_AGE_MS = 24 * 3600000;
export function editionClock(now = new Date()) {
  const hk = new Date(now.getTime() + 8 * 3600000);
  const calendar = hk.toISOString().slice(0,10);
  const minutes = hk.getUTCHours()*60 + hk.getUTCMinutes();
  return {calendar, due: new Date(hk.getTime()-(minutes<480?86400000:0)).toISOString().slice(0,10), grace:minutes>=480 && minutes<555};
}
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
export function payload(text, variable) {
  const prefix = 'window.'+variable;
  const match = text.match(/^\s*window\.([A-Z_]+)\s*=\s*([\s\S]+?);?\s*$/);
  if (!match || match[1]!==variable) throw new Error('Invalid '+prefix+' payload');
  return JSON.parse(match[2]);
}
async function boundedBytes(url, fetcher, ordinary=false) {
  let res;
  try { res=await fetcher(url,{headers:{...(ordinary?{}:{'Cache-Control':'no-cache'}),'User-Agent':'AIson-independent-watchdog/2.0'},signal:AbortSignal.timeout(15000)}); }
  catch(error){throw new Error('Network fetch failed: '+new URL(url).pathname+' '+String(error));}
  if (!res.ok) { const e=new Error('Network fetch failed: '+new URL(url).pathname+' HTTP '+res.status); e.status=res.status; throw e; }
  const reader=res.body.getReader(); const chunks=[]; let size=0;
  try { while(true) {const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw new Error('Response exceeds monitor limit');chunks.push(value);} }
  finally {await reader.cancel();}
  const bytes=new Uint8Array(size);let pos=0;for(const part of chunks){bytes.set(part,pos);pos+=part.byteLength;}
  return bytes;
}
async function sha(bytes) {return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function inspectMode(now,fetcher,ordinary) {
  const clock=editionClock(now); const stamp=now.getTime();
  const readBytes=url=>boundedBytes(ordinary&&url.startsWith(SITE)?url:url+(url.includes('?')?'&':'?')+'watch='+stamp,fetcher,ordinary&&url.startsWith(SITE));
  const read=async url=>new TextDecoder('utf-8',{fatal:true}).decode(await readBytes(url));
  const result={checkedAt:now.toISOString(),dueEdition:clock.due,edition:null,state:'failed',checks:[],errors:[],observations:{}};
  let preparing=false;
  let phase='daily';
  const fail=error=>{const message=error instanceof Error?error.message:String(error);const key=message.startsWith('Network fetch failed:')?'network:'+phase:phase;result.errors.push(message);result.observations[key]={failed:true,detail:message};};
  try {
    const receipt=JSON.parse(await read(SITE+'data/publication.json'));
    const yesterday = new Date(Date.parse(clock.calendar+'T00:00:00Z')-86400000).toISOString().slice(0,10);
    preparing = clock.grace && receipt.editionDate===yesterday;
    if (receipt.editionDate !== clock.due && !preparing) throw new Error('Public edition '+receipt.editionDate+'; expected '+clock.due);
    const edition=receipt.editionDate;
    result.edition=receipt.editionDate;result.commit=receipt.commitSha;
    if (!/^[0-9a-f]{40}$/.test(receipt.commitSha||'')) throw new Error('Missing publication commit');
    if (canonical(Object.keys(receipt.artifacts||{}).sort())!==canonical([...ARTIFACTS].sort())) throw new Error('Missing artifact hashes');
    phase='hash';
    const texts={};
    // Keep simultaneous outgoing connections below platform limits.
    for (const group of [ARTIFACTS.slice(0,2),ARTIFACTS.slice(2)]) {
      await Promise.all(group.map(async path=>{const raw=await readBytes(SITE+path);const actual=await sha(raw);if(actual!==receipt.artifacts[path])throw new Error('Public hash mismatch: '+path+' expected='+receipt.artifacts[path]+' actual='+actual);texts[path]=new TextDecoder('utf-8',{fatal:true}).decode(raw);}));
    }
    if(await sha(await readBytes(SITE))!==receipt.artifacts['index.html'])throw new Error('Public hash mismatch: /');
    result.checks.push('public-artifacts');
    result.observations.hash={failed:false};phase='daily';
    const rows=payload(texts['data/latest.js'],'AISON_NEWS');
    const editorial=payload(texts['data/editorial.js'],'AISON_EDITORIAL');
    if (!Array.isArray(rows)||!rows.length||rows.length>10||rows.length!==receipt.storyCount) throw new Error('Invalid story count');
    if (new Set(rows.map(x=>x.id)).size!==rows.length||canonical(rows.map(x=>x.rank).sort((a,b)=>a-b))!==canonical(rows.map((_,i)=>i+1))) throw new Error('Invalid IDs/ranks');
    if (rows.some(x=>x.date!==edition||x.verified!==true)) throw new Error('Invalid story date/verification');
    if (editorial.date!==edition||canonical(editorial.top3Ids)!==canonical(receipt.top3Ids)||editorial.top3Ids.some(id=>!rows.some(r=>r.id===id))) throw new Error('Editorial mismatch');
    result.checks.push('daily-editorial');
    const sources = await Promise.all(['daily','editorial'].map(kind=>read(RAW+'content/'+kind+'/'+edition+'.json').then(JSON.parse)));
    const [source,meta]=sources;
    if (source.length!==rows.length||source.some(r=>!rows.some(pub=>pub.id===r.id&&Object.keys(r).every(k=>canonical(r[k])===canonical(pub[k]))))) throw new Error('main DAILY differs from public');
    if (Object.keys(meta).some(k=>canonical(meta[k])!==canonical(editorial[k]))) throw new Error('main editorial differs from public');
    result.checks.push('main-source');if(!preparing)result.observations.daily={failed:false};
  } catch(error) {fail(error);}
  // A DAILY failure must not mask a LIVE failure.
  // Evaluate source freshness even if the public LIVE feed is stale or unreachable.
  let liveSource;
  phase='live-freshness';
  try {
    liveSource=JSON.parse(await read(RAW+'content/live.json'));
    if(!Array.isArray(liveSource))throw new Error('Invalid LIVE feed');
    const currentItems=liveSource.filter(item=>item.active===true&&item.verified===true);
    const publishedTimes=currentItems.map(item=>Date.parse(item.publishedAt));
    if(!publishedTimes.length||publishedTimes.some(time=>!Number.isFinite(time)))throw new Error('No valid active verified LIVE items');
    const latest=Math.max(...publishedTimes),ageMs=now.getTime()-latest;
    result.latestLiveAt=new Date(latest).toISOString();
    result.liveAgeHours=Math.round(ageMs/360000)/10;
    if(ageMs>MAX_LIVE_AGE_MS)throw new Error('LIVE editorial freshness overdue: latest '+result.latestLiveAt+' ('+result.liveAgeHours+'h old). Content needs a verified new LIVE scan; redeploying stale sources will not help.');
    if(ageMs<0)throw new Error('LIVE publication timestamp is in the future');
    result.observations['live-freshness']={failed:false};result.checks.push('live-freshness');
  }catch(error){fail(error);}
  phase='live-integrity';
  try{
    const livePublic=payload(await read(SITE+'data/live.js'),'AISON_LIVE');
    if(!Array.isArray(liveSource))throw new Error('LIVE source unavailable; public equality unverified');
    if(canonical(liveSource)!==canonical(livePublic))throw new Error('main LIVE differs from public');
    result.observations['live-integrity']={failed:false};result.checks.push('live-source');
  }catch(error){fail(error);}
  if(!result.errors.length)result.state=preparing?'preparing':'healthy';
  return result;
}
export async function inspect(now=new Date(),fetcher=fetch) {
  const fresh=await inspectMode(now,fetcher,false);
  const ordinary=await inspectMode(now,fetcher,true);
  const observations={};
  for(const key of new Set([...Object.keys(fresh.observations),...Object.keys(ordinary.observations)])){
    const pair=[fresh.observations[key],ordinary.observations[key]];
    const bad=pair.filter(x=>x?.failed);
    if(bad.length)observations[key]={failed:true,detail:bad.map(x=>x.detail).join('; ')};
    else if(pair.every(x=>x?.failed===false))observations[key]={failed:false};
  }
  for(const phase of ['daily','hash','live-integrity','live-freshness']){
    const k='network:'+phase;
    if(!observations[k]&&observations[phase]?.failed===false)observations[k]={failed:false};
  }
  const errors=[...fresh.errors.map(e=>'cache-bust: '+e),...ordinary.errors.map(e=>'ordinary: '+e)];
  if(fresh.commit&&ordinary.commit&&fresh.commit!==ordinary.commit){
    const detail='Ordinary and cache-busted publication commits differ';
    observations.hash={failed:true,detail};errors.push(detail);
  }
  const state=errors.length?'failed':(fresh.state==='preparing'||ordinary.state==='preparing'?'preparing':'healthy');
  return {...fresh,state,errors,observations,ordinaryCommit:ordinary.commit||null,
    checks:fresh.checks.filter(x=>ordinary.checks.includes(x)),modes:{fresh:fresh.state,ordinary:ordinary.state}};
}
const MINUTE=60000, REMINDER=12*3600000;
export async function processTick(env,now=new Date(),fetcher=fetch,notify=async()=>false) {
  const previous=await env.MONITOR_STATE.get('status',{type:'json'});
  if(previous?.checkedAt&&Date.parse(previous.checkedAt)>=now.getTime())return previous;
  const current=await inspect(now,fetcher);
  const at=now.toISOString(),ms=+now;
  const incidents={...(previous?.incidents||{})};
  if(!previous?.incidents&&(previous?.incidentOpen||previous?.recoveryPending)){
    const legacy=previous.failureKind==='hash'||previous.errors?.some(e=>e.startsWith('Public hash mismatch:'))?'hash':'legacy';
    incidents[legacy]={firstAt:previous.firstFailureAt||previous.checkedAt||at,count:previous.failures||2,
      lastSent:previous.lastNotification||null,open:true,recoveryPending:Boolean(previous.recoveryPending)};
  }
  const obs={...current.observations};
  current.unhealthySince=current.state==='failed'?(previous?.unhealthySince||at):null;
  if(current.state==='failed'&&ms-Date.parse(current.unhealthySince)>=15*MINUTE){
    const activeDelivered=Object.entries(incidents).some(([k,i])=>k!=='overall'&&obs[k]?.failed&&i.lastSent);
    if(!activeDelivered||incidents.overall)obs.overall={failed:true,detail:'Continuous publication failure for at least 15 minutes'};
  }else if(current.state==='healthy')obs.overall={failed:false};
  if(current.state==='healthy')obs.legacy={failed:false};
  const alert=[],recover=[];
  for(const [key,o] of Object.entries(obs)){
    const old=incidents[key];
    if(o.failed){
      const i=incidents[key]={...(old||{}),firstAt:old?.firstAt||at,count:(old?.count||0)+1,detail:o.detail,recoveryPending:false};
      const delay=key==='hash'?15:5;
      const confirmed=key==='overall'||(i.count>=(key==='hash'?4:2)&&ms-Date.parse(i.firstAt)>=delay*MINUTE);
      if(confirmed)i.open=true;
      if(confirmed&&(!i.lastSent||ms-Date.parse(i.lastSent)>=REMINDER))alert.push(key);
    }else if(old){
      if(old.lastSent){old.recoveryPending=true;recover.push(key);}
      else delete incidents[key];
    }
  }
  current.alertState=env.ALERT_TO?'configured':'not-configured';
  current.incidents=incidents;
  async function deliver(keys,recovered){
    if(!keys.length)return;
    try{
      const state={...current,notificationKeys:keys,errors:keys.map(k=>k+': '+(recovered?'verified recovery':incidents[k]?.detail||'failed'))};
      if(await notify(state,recovered)){
        for(const k of keys){if(recovered)delete incidents[k];else incidents[k].lastSent=at;}
      }else if(current.alertState!=='delivery-failed')current.alertState='not-configured';
    }catch(error){current.alertState='delivery-failed';current.alertError=String(error);}
  }
  if(alert.length>1&&alert.includes('overall')&&!incidents.overall.lastSent){
    alert.splice(alert.indexOf('overall'),1);delete incidents.overall;
  }
  await deliver(alert,false);await deliver(recover,true);
  current.incidentOpen=Object.values(incidents).some(i=>i.open);
  current.recoveryPending=Object.values(incidents).some(i=>i.recoveryPending);
  current.lastNotification=Object.values(incidents).map(i=>i.lastSent).filter(Boolean).sort().at(-1)||previous?.lastNotification||null;
  // Only scheduled events write, so public reads cannot trigger work or emails.
  await env.MONITOR_STATE.put('status',JSON.stringify(current));
  console.log(JSON.stringify({event:'publication-monitor',...current}));
  if(current.alertState==='delivery-failed')throw new Error('Independent alert delivery failed');
  return current;
}
export default {
  async scheduled(controller,env,ctx) {
    await processTick(env,new Date(controller.scheduledTime),fetch,async (state,recovered)=>{
      if(!env.ALERT_TO||!env.ALERT_FROM||!env.ALERT_EMAIL)return false;
      await env.ALERT_EMAIL.send({to:env.ALERT_TO,from:env.ALERT_FROM,subject:recovered?(state.state==='healthy'?'AIson 發布已恢復':'AIson 部分監察已恢復'):'AIson 發布異常',
        text:'香港版本：'+state.dueEdition+'\n核對時間：'+state.checkedAt+'\n狀態：'+state.state+'\n'+state.errors.join('\n')+'\nhttps://aison.hk/\nhttps://github.com/palyuepal/aison-news/actions'});
      return true;
    });
  },
  async fetch(request,env) {
    if(request.method!=='GET'||new URL(request.url).pathname!=='/health')return new Response('Not found',{status:404});
    const state=await env.MONITOR_STATE.get('status',{type:'json'});
    const stale=!state||Date.now()-Date.parse(state.checkedAt)>12*60000;
    return Response.json({state:stale?'monitor-stale':state.state,checkedAt:state?.checkedAt||null,edition:state?.edition||null,alertState:state?.alertState||'not-configured'},
      {status:!stale&&state.state==='healthy'&&state.alertState!=='delivery-failed'?200:503,headers:{'Cache-Control':'no-store'}});
  }
};
