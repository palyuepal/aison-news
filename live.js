(()=>{
  const root=document.getElementById('liveList');
  if(!root)return;
  const panel=root.closest('.live-panel');
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const safeUrl=raw=>{try{const u=new URL(String(raw||''),document.baseURI);return u.protocol==='https:'||u.protocol==='http:'?u.href:''}catch{return ''}};
  const dateOnly=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value);
  const dateObj=value=>dateOnly(value)?new Date(`${value}T00:00:00+08:00`):new Date(value);
  const timeMs=value=>{const t=dateObj(value).getTime();return Number.isFinite(t)?t:0};
  const relative=value=>{
    const t=dateObj(value); if(Number.isNaN(t.getTime()))return '';
    if(dateOnly(value))return new Intl.DateTimeFormat('zh-HK',{month:'numeric',day:'numeric',timeZone:'Asia/Hong_Kong'}).format(t);
    const mins=Math.max(0,Math.floor((Date.now()-t.getTime())/60000));
    if(mins<1)return '剛剛';
    if(mins<60)return `${mins} 分鐘前`;
    const hours=Math.floor(mins/60); if(hours<24)return `${hours} 小時前`;
    return new Intl.DateTimeFormat('zh-HK',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Hong_Kong'}).format(t);
  };
  const ensureTimelineLink=()=>{
    if(!panel||panel.querySelector('.live-timeline-link'))return;
    const rule=panel.querySelector('.live-rule');
    const link=document.createElement('a');
    link.className='live-timeline-link';
    link.href='live.html';
    link.dataset.analyticsSlot='live_stream';
    link.textContent='查看完整 LIVE 時間線 →';
    link.style.cssText='display:inline-flex;margin-top:12px;font-size:12px;font-weight:900;text-decoration:none;position:relative;z-index:2';
    link.addEventListener('mouseenter',()=>{link.style.textDecoration='underline'});
    link.addEventListener('mouseleave',()=>{link.style.textDecoration='none'});
    if(rule)rule.before(link);else panel.appendChild(link);
  };

  const levelLabel=item=>({breaking:'● 重大快訊',update:'◆ 即時更新',followup:'↻ 持續跟進'})[item.level]||(item.active!==false?'● 重大快訊':'◆ 即時更新');
  const items=(window.AISON_LIVE||[])
    .filter(item=>item&&item.publishedAt)
    .slice()
    .sort((a,b)=>timeMs(b.publishedAt)-timeMs(a.publishedAt))
    .slice(0,3);

  ensureTimelineLink();
  if(!items.length){
    root.innerHTML='<div class="live-empty"><span class="live-pulse"></span><div><b>新聞流整理中</b><small>已核實嘅 AI 更新會按香港時間顯示。</small></div></div>';
    return;
  }
  root.innerHTML=items.map(item=>{
    const href=safeUrl(item.sourceUrl);
    const source=href?`<a class="live-source" href="${esc(href)}" target="_blank" rel="noopener noreferrer" data-analytics-event="live_source_open" data-analytics-content="${esc(item.sourceLabel||'source')}" data-analytics-slot="live_stream">${esc(item.sourceLabel||'核實來源')} ↗</a>`:'';
    const title=item.articleId?`<a href="news/${encodeURIComponent(item.articleId)}.html" data-analytics-event="live_story_open" data-analytics-content="${esc(item.articleId)}" data-analytics-slot="live_stream">${esc(item.title)}</a>`:esc(item.title);
    return `<article class="live-item"><div class="live-item-top"><span class="live-time">${esc(relative(item.publishedAt))}</span>${item.verified!==false?'<span class="live-verified">✓ 已核實</span>':''}</div><span class="live-tier">${esc(levelLabel(item))}</span><h4>${title}</h4><p>${esc(item.summary||'')}</p><div class="live-item-foot"><span>${esc(item.category||'AI 快訊')}</span>${source}</div></article>`;
  }).join('');
})();
