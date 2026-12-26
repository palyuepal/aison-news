(() => {
  const $=(s,r=document)=>r.querySelector(s);
  const esc=(s='')=>String(s).replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
  const safeUrl=raw=>{try{const u=new URL(String(raw||''),document.baseURI);return u.protocol==='https:'||u.protocol==='http:'?u.href:''}catch{return ''}};
  const fmt=s=>{try{const raw=String(s||'').trim();if(!raw)return '';const d=/^\d{4}-\d{2}-\d{2}$/.test(raw)?new Date(raw+'T00:00:00+08:00'):new Date(raw);if(Number.isNaN(d.getTime()))return raw;return new Intl.DateTimeFormat('zh-HK',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch{return String(s||'')}};
  const GENERIC=new Set(['AI','人工智能','AI Agent','Agent','產業','產品','研究','政策','治理','基建','AI 工具','AI 安全','AI 晶片','創作者','開發者','模型安全','資料中心']);

  function currentStory(){
    const rows=window.AISON_NEWS||[];
    const id=window.AISON_ARTICLE_ID||new URLSearchParams(location.search).get('id')||rows[0]?.id;
    return rows.find(item=>item.id===id)||rows[0]||null;
  }
  function addStyles(){
    if(document.getElementById('aison-article-enhancements-style'))return;
    const style=document.createElement('style');
    style.id='aison-article-enhancements-style';
    style.textContent=`
      .article-visual.has-story-card{display:block;min-height:0;aspect-ratio:1200/630;background:#061a3a}.article-visual.has-story-card>.article-orbit,.article-visual.has-story-card>.article-brand-mark,.article-visual.has-story-card>img:not(.article-story-card),.article-visual.has-story-card>span:not(.article-story-caption),.article-visual.has-story-card>.article-editorial-fallback{display:none}.article-visual .article-story-card{display:none}.article-visual.has-story-card .article-story-card{display:block;position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;border-radius:0;filter:none}.article-story-caption{display:none!important}.article-visual.has-story-card .article-story-caption{display:inline-flex!important;left:16px;right:auto;bottom:14px;max-width:calc(100% - 32px);background:rgba(6,26,58,.9);color:#ffe187;border:1px solid rgba(255,255,255,.15);backdrop-filter:blur(8px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .article-visual.has-editorial-fallback{display:grid;place-items:center;min-height:0;aspect-ratio:1200/630;background:radial-gradient(circle at 82% 20%,rgba(242,183,5,.22),transparent 26%),radial-gradient(circle at 16% 82%,rgba(52,139,204,.20),transparent 30%),linear-gradient(145deg,#071a33,#0d3765)}
      .article-visual.has-editorial-fallback>.article-orbit,.article-visual.has-editorial-fallback>.article-brand-mark,.article-visual.has-editorial-fallback>img,.article-visual.has-editorial-fallback>span:not(.article-editorial-fallback){display:none!important}
      .article-editorial-fallback{display:none;position:relative;z-index:2;max-width:78%;text-align:center;color:#fff}.article-visual.has-editorial-fallback .article-editorial-fallback{display:flex;flex-direction:column;align-items:center;gap:9px}.article-editorial-fallback small{color:#F2B705;font-size:11px;font-weight:950;letter-spacing:.18em}.article-editorial-fallback strong{font-family:Georgia,"Noto Serif TC",serif;font-size:clamp(24px,3vw,38px)}.article-editorial-fallback span{color:#b8c8dc;font-size:12px}
      .event-timeline{margin:26px 0;padding:22px;border:1px solid #d5e3f4;border-radius:18px;background:#fff}.event-timeline-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:17px}.event-timeline-head small{display:block;color:#174c92;font-size:10px;font-weight:950;letter-spacing:.08em}.event-timeline-head h2{margin:5px 0 4px!important;font-size:23px!important;color:#061a3a}.event-timeline-head p{margin:0!important;color:#61728d;font-size:12px!important;line-height:1.55!important}.event-timeline-link{flex:0 0 auto;font-size:11px;font-weight:900;color:#174c92;text-decoration:none}.event-timeline-list{position:relative;margin-left:7px;padding-left:24px}.event-timeline-list:before{content:'';position:absolute;left:5px;top:5px;bottom:5px;width:2px;background:#dce8f7}.event-timeline-item{position:relative;padding:0 0 19px}.event-timeline-item:last-child{padding-bottom:0}.event-timeline-item:before{content:'';position:absolute;left:-24px;top:5px;width:12px;height:12px;border-radius:50%;background:#fff;border:3px solid #9db9df;box-sizing:border-box}.event-timeline-item.current:before{border-color:#174c92;background:#ffc928}.event-timeline-meta{display:flex;gap:7px;align-items:center;flex-wrap:wrap;color:#61728d;font-size:10px;font-weight:850}.event-timeline-now{padding:3px 6px;border-radius:999px;background:#eef5ff;color:#174c92}.event-timeline-item h3{margin:6px 0 5px!important;font-size:14px!important;line-height:1.5!important;color:#102a50}.event-timeline-item p{margin:0!important;color:#526780;font-size:12px!important;line-height:1.6!important}.event-timeline-item a{display:inline-block;margin-top:6px;color:#174c92;font-size:11px;font-weight:900;text-decoration:none}
      .source-transparency{margin-top:24px;padding:20px;border:1px solid #d5e3f4;border-radius:17px;background:linear-gradient(145deg,#f8fbff,#fff)}.source-transparency-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}.source-transparency-kicker{color:#174c92;font-size:10px;font-weight:950;letter-spacing:.08em}.source-transparency h3{margin:5px 0 4px;font-size:20px;color:#061a3a}.source-transparency-intro{margin:0;color:#61728d;font-size:12px;line-height:1.6}.source-grade{flex:0 0 auto;padding:6px 9px;border-radius:999px;background:#eaf7ef;color:#176b3b;font-size:9px;font-weight:950}.source-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;align-items:center;margin-top:15px;padding:15px;border:1px solid #e0e9f5;border-radius:13px;background:#fff}.source-card small{display:block;color:#61728d;font-size:10px;font-weight:850}.source-card b{display:block;margin-top:4px;color:#102a50;font-size:14px}.source-card p{margin:5px 0 0!important;color:#526780;font-size:11px!important;line-height:1.55!important}.source-card a{padding:8px 10px;border-radius:9px;background:#061a3a;color:#fff;text-decoration:none;font-size:10px;font-weight:900}.source-transparency-foot{display:flex;gap:10px;flex-wrap:wrap;margin-top:13px;padding-top:12px;border-top:1px solid #e0e9f5;color:#61728d;font-size:10px}.source-transparency-foot a{color:#174c92;font-weight:900;text-decoration:none}
      html[data-theme="dark"] .event-timeline,html[data-theme="dark"] .source-transparency{background:#14243a!important;border-color:#2a3e58!important;color:#eaf1fb!important}
      html[data-theme="dark"] .event-timeline-head small,html[data-theme="dark"] .source-transparency-kicker,html[data-theme="dark"] .event-timeline-link,html[data-theme="dark"] .event-timeline-item a,html[data-theme="dark"] .source-transparency-foot a{color:#9cc4ff!important}
      html[data-theme="dark"] .event-timeline-head h2,html[data-theme="dark"] .event-timeline-item h3,html[data-theme="dark"] .source-transparency h3,html[data-theme="dark"] .source-card b{color:#eaf1fb!important}
      html[data-theme="dark"] .event-timeline-head p,html[data-theme="dark"] .event-timeline-meta,html[data-theme="dark"] .event-timeline-item p,html[data-theme="dark"] .source-transparency-intro,html[data-theme="dark"] .source-card small,html[data-theme="dark"] .source-card p,html[data-theme="dark"] .source-transparency-foot{color:#b8c8dc!important}
      html[data-theme="dark"] .event-timeline-list:before{background:#2d4666}
      html[data-theme="dark"] .event-timeline-item:before{background:#14243a;border-color:#6990c2}
      html[data-theme="dark"] .event-timeline-item.current:before{border-color:#f2b705;background:#f2b705}
      html[data-theme="dark"] .event-timeline-now{background:#1e3654;color:#9cc4ff}
      html[data-theme="dark"] .source-grade{background:#153629;color:#7fe0ad}
      html[data-theme="dark"] .source-card{background:#0f1d30!important;border-color:#2a3e58!important}
      html[data-theme="dark"] .source-card a{background:#2563eb!important;color:#fff!important}
      html[data-theme="dark"] .source-transparency-foot{border-top-color:#2a3e58}
      @media(max-width:720px){.event-timeline,.source-transparency{padding:17px}.event-timeline-head,.source-transparency-head{flex-direction:column}.source-card{grid-template-columns:1fr}.source-card a{justify-self:start}.article-visual.has-story-card{margin-top:4px}}
    `;
    document.head.appendChild(style);
  }
  function renderEditorialFallback(root,n){
    root.classList.remove('has-story-card');
    root.classList.add('has-editorial-fallback');
    let fallback=root.querySelector('.article-editorial-fallback');
    if(!fallback){
      fallback=document.createElement('span');fallback.className='article-editorial-fallback';
      const tags=(n.tags||[]).filter(Boolean).slice(0,2).join(' · ');
      fallback.innerHTML='<small>AIson NEWS</small><strong>'+esc(n.category||'AI NEWS')+'</strong><span>'+esc(tags||'新聞圖片待補')+'</span>';
      root.append(fallback);
    }
    root.dataset.storyCard='fallback';
  }
  function renderHeroVisual(n){
    const root=$('.article-visual');if(!root||root.dataset.storyCard==='1')return;
    const visual=n.visual&&typeof n.visual==='object'?n.visual:null;
    if(!visual?.src){renderEditorialFallback(root,n);return}
    // If broadsheet hides .article-visual, keep the visible .news-visual inside #articleBody intact.
    if(getComputedStyle(root).display==='none')return;
    const imgUrl=safeUrl(visual.src);
    if(!imgUrl){renderEditorialFallback(root,n);return}
    root.dataset.storyCard='1';
    const img=document.createElement('img');img.className='article-story-card';img.decoding='async';img.loading='eager';
    const caption=document.createElement('span');caption.className='article-story-caption';
    img.alt=visual.alt||`${n.title}｜新聞相關圖片`;
    caption.textContent=visual.kind==='official-press'?`OFFICIAL PRESS VISUAL · ${visual.credit||'來源已標示'}`:`AIson ORIGINAL VISUAL · ${visual.credit||'AIson'}`;
    img.src=imgUrl;
    const body=$('#articleBody');if(body){body.querySelectorAll('.news-visual img').forEach(image=>{if(new URL(image.currentSrc||image.src,document.baseURI).href===img.src)image.closest('.news-visual')?.remove()})}
    img.addEventListener('load',()=>{root.classList.remove('has-editorial-fallback');root.classList.add('has-story-card')},{once:true});
    img.addEventListener('error',()=>{img.remove();caption.remove();renderEditorialFallback(root,n)},{once:true});
    root.append(img,caption);
  }
  function sourceExplanation(type='',label=''){
    const text=(type+' '+label).toLowerCase();
    if(/官方|政府|監管|論文|研究|company|official/.test(text))return '優先使用原始／官方資料，方便讀者核對事件本身，而不是只依賴二手轉述。';
    if(/reuters|ap|bloomberg|financial times|ft|wsj|可靠媒體/.test(text))return '使用具編採流程的可靠媒體報道；關鍵數字與爭議性主張仍應與官方資料或其他來源交叉核實。';
    return 'AIson 會標示來源類型，讓讀者分辨原始資料、可靠媒體與補充背景。';
  }
  function collectSources(n){
    const seen=new Set(), list=[];
    const push=(label,rawUrl,type)=>{
      const url=safeUrl(rawUrl);
      if(!url||seen.has(url))return;
      seen.add(url);
      let host='';try{host=new URL(url).hostname.replace(/^www\./,'')}catch{}
      list.push({label:String(label||host||'查看原始資料'),url,type:String(type||'來源')});
    };
    if(Array.isArray(n.sources)&&n.sources.length){
      n.sources.forEach(s=>{if(s&&s.url)push(s.label,s.url,s.type)});
    }else if(n.sourceUrl){
      push(n.sourceLabel||'主要來源',n.sourceUrl,n.sourceType||'來源');
    }
    if(Array.isArray(n.references)){
      n.references.forEach(item=>{
        if(typeof item==='string')push('',item,'延伸來源');
        else if(item&&typeof item==='object'&&item.url)push(item.label||item.title,item.url,item.type||'延伸來源');
      });
    }
    return list;
  }
  function renderSourceCard(n){
    const old=$('#articleBody .source');if(!old||$('#articleBody .source-transparency'))return;
    const valid=collectSources(n);
    if(!valid.length)return;
    const hostname=url=>{try{return new URL(url).hostname.replace(/^www\./,'')}catch{return ''}};
    const updatedNote=old.querySelector('.source-updated')?.textContent?.trim()||'';
    const visualSource=safeUrl(n.visual?.sourceUrl||'');
    const wrapper=document.createElement('section');wrapper.className='source-transparency';
    wrapper.innerHTML=`<div class="source-transparency-head"><div><div class="source-transparency-kicker">SOURCE TRANSPARENCY</div><h3>來源與核實方式</h3><p class="source-transparency-intro">AIson 將「來源講咗乜」同「AIson 點樣解讀」分開，方便你自行核對。</p></div><span class="source-grade">${n.verified?'✓ 已核實':'來源已標示'}</span></div><div>${valid.map((s,index)=>`<div class="source-card"><div><small>${esc(s.type||'來源')} · ${esc(hostname(s.url))}${index===0?' · 主要來源':''}</small><b>${esc(s.label||'查看原始資料')}</b><p>${esc(sourceExplanation(s.type||'',s.label||''))}</p></div><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">開啟來源 ↗</a></div>`).join('')}</div><div class="source-transparency-foot"><span>文章日期 ${esc(fmt(n.date))}</span>${n.updatedAt?`<span>最後更新 ${esc(fmt(n.updatedAt))}</span>`:''}${updatedNote?`<span>${esc(updatedNote)}</span>`:''}${visualSource?`<a href="${esc(visualSource)}" target="_blank" rel="noopener noreferrer">圖片來源／授權頁 →</a>`:''}<a href="methodology.html">編採方法 →</a><a href="corrections.html">更正紀錄 →</a></div>`;
    old.replaceWith(wrapper);
  }
  function loadIndex(){
    if(window.AISON_SEARCH_INDEX_PROMISE)return window.AISON_SEARCH_INDEX_PROMISE;
    const p=fetch('data/search-index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(`search index ${r.status}`);return r.json()}).then(rows=>Array.isArray(rows)?rows:[]);
    window.AISON_SEARCH_INDEX_PROMISE=p;
    p.catch(()=>{if(window.AISON_SEARCH_INDEX_PROMISE===p)window.AISON_SEARCH_INDEX_PROMISE=null});
    return p;
  }
  function loadRegistry(){
    if(window.AISON_STORYLINE_REGISTRY_PROMISE)return window.AISON_STORYLINE_REGISTRY_PROMISE;
    const p=fetch('data/storylines.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(`storyline registry ${r.status}`);return r.json()}).then(data=>data&&typeof data==='object'?data:{topics:[],storylines:[]});
    window.AISON_STORYLINE_REGISTRY_PROMISE=p;
    p.catch(()=>{if(window.AISON_STORYLINE_REGISTRY_PROMISE===p)window.AISON_STORYLINE_REGISTRY_PROMISE=null});
    return p;
  }
  function exactHits(rows,tag,n){return rows.filter(item=>item.id===n.id||item.category===tag||(item.tags||[]).includes(tag))}
  function chooseTopic(rows,n,registry){
    if(n.storylineId){
      const line=(registry.storylines||[]).find(item=>item.id===n.storylineId);
      const hits=rows.filter(item=>item.storylineId===n.storylineId);
      if(hits.length)return {tag:line?.name||'同一故事線',hits,count:hits.length,href:`topics.html?storyline=${encodeURIComponent(n.storylineId)}`,kind:'storyline'};
    }
    if(n.topicId){
      const topic=(registry.topics||[]).find(item=>item.id===n.topicId);
      const hits=rows.filter(item=>item.topicId===n.topicId);
      if(hits.length>=2)return {tag:topic?.name||'同一主題',hits,count:hits.length,href:`topics.html?topicId=${encodeURIComponent(n.topicId)}`,kind:'topicId'};
    }
    const candidates=[...(n.tags||[]),n.category].filter(Boolean).filter((value,index,all)=>all.indexOf(value)===index&&!GENERIC.has(value));
    const scored=candidates.map(tag=>{const hits=exactHits(rows,tag,n);return {tag,hits,count:hits.length,href:`topics.html?topic=${encodeURIComponent(tag)}`,kind:'tag'}}).filter(x=>x.count>=2).sort((a,b)=>{
      const aIdeal=a.count<=8?0:1,bIdeal=b.count<=8?0:1;
      return aIdeal-bIdeal||a.count-b.count||String(b.tag).length-String(a.tag).length;
    });
    if(scored[0])return scored[0];
    const fallback=[...(n.tags||[]),n.category].filter(Boolean).map(tag=>({tag,hits:exactHits(rows,tag,n),href:`topics.html?topic=${encodeURIComponent(tag)}`,kind:'tag'})).filter(x=>x.hits.length>=2).sort((a,b)=>a.hits.length-b.hits.length);
    return fallback[0]?{...fallback[0],count:fallback[0].hits.length}:null;
  }
  function renderTimeline(n,rows,registry){
    const body=$('#articleBody');if(!body||body.querySelector('.event-timeline'))return;
    const topic=chooseTopic(rows,n,registry);if(!topic)return;
    let hits=topic.hits.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||((Number(b.rank)||0)-(Number(a.rank)||0)));
    if(hits.length>5){const currentIndex=hits.findIndex(x=>x.id===n.id);const start=Math.max(0,Math.min(currentIndex-2,hits.length-5));hits=hits.slice(start,start+5)}
    const section=document.createElement('section');section.className='event-timeline';
    const intro=topic.kind==='storyline'?'由穩定 storylineId 串起同一事件的已發布報道，避免只因公司或關鍵字相同而錯誤合併。':'由 AIson 新聞庫串起相關已發布報道，睇清事件點樣演變。';
    section.innerHTML=`<div class="event-timeline-head"><div><small>STORY TIMELINE${topic.kind==='storyline'?' · VERIFIED THREAD':''}</small><h2>事件時間線｜${esc(topic.tag)}</h2><p>${esc(intro)}</p></div><a class="event-timeline-link" href="${topic.href}">睇完整主題 →</a></div><div class="event-timeline-list">${hits.map(item=>`<article class="event-timeline-item${item.id===n.id?' current':''}"><div class="event-timeline-meta"><span>${esc(fmt(item.date))}</span><span>·</span><span>${esc(item.category||'AI')}</span>${item.id===n.id?'<span class="event-timeline-now">你正在閱讀</span>':''}</div><h3>${esc(item.title)}</h3><p>${esc(item.excerpt||'')}</p>${item.id!==n.id?`<a href="news/${encodeURIComponent(item.id)}.html">閱讀這一節 →</a>`:''}</article>`).join('')}</div>`;
    const source=body.querySelector('.source-transparency,.source');
    const anchor=source?.closest('details.reader-collapsible')||source;
    if(anchor)anchor.insertAdjacentElement('beforebegin',section);else body.appendChild(section);
  }
  function relatedScore(item,n){
    if(item.id===n.id)return -999;
    const shared=(item.tags||[]).filter(tag=>(n.tags||[]).includes(tag));
    const genericPenalty=shared.filter(tag=>GENERIC.has(tag)).length;
    const specific=shared.length-genericPenalty;
    const storylineBoost=n.storylineId&&item.storylineId===n.storylineId?30:0;
    const topicBoost=n.topicId&&item.topicId===n.topicId?8:0;
    return storylineBoost+topicBoost+specific*6+genericPenalty*2+(item.category===n.category?2:0)+(item.date===n.date?1:0);
  }
  function wrapSecondary(element,label,className=''){
    if(!element||element.closest('details.reader-collapsible'))return;
    const details=document.createElement('details');details.className=`reader-collapsible ${className}`.trim();
    const summary=document.createElement('summary');summary.textContent=label;
    element.parentNode.insertBefore(details,element);details.append(summary,element);
  }
  function collapseSupplementary(body){
    if(!body)return;
    wrapSecondary(body.querySelector('.source-transparency'),'來源與核實方式','source-details');
    wrapSecondary(body.querySelector('.event-timeline'),'事件時間線','timeline-details');
  }
  function renderRelated(n,rows,registry){
    const root=$('#articleRelated');if(!root)return;
    const hubCards=[...root.querySelectorAll('a.article-related-card[href*="topics/"]')].map(card=>card.outerHTML);
    const ranked=rows.filter(item=>item.id!==n.id).map(item=>({...item,_score:relatedScore(item,n),_shared:(item.tags||[]).filter(tag=>(n.tags||[]).includes(tag))})).filter(item=>item._score>0).sort((a,b)=>b._score-a._score||String(b.date||'').localeCompare(String(a.date||''))).slice(0,hubCards.length?2:3);
    if(!ranked.length&&!hubCards.length)return;
    const lineName=id=>(registry.storylines||[]).find(line=>line.id===id)?.name||'同一故事線';
    const topicName=id=>(registry.topics||[]).find(topic=>topic.id===id)?.name||'同一主題';
    const storyCards=ranked.map(item=>{
      const reason=item._shared.filter(tag=>!GENERIC.has(tag)).slice(0,2);
      let label=reason.length?`共同脈絡：${reason.join('、')}`:`同一分類：${item.category}`;
      if(n.storylineId&&item.storylineId===n.storylineId)label=`同一故事線：${lineName(n.storylineId)}`;
      else if(n.topicId&&item.topicId===n.topicId)label=`同一主題：${topicName(n.topicId)}`;
      return `<a class="article-related-card" href="news/${encodeURIComponent(item.id)}.html"><small>${esc(label)}</small><b>${esc(item.title)}</b><span>${esc(fmt(item.date))} · 繼續閱讀 →</span></a>`;
    });
    root.innerHTML=[...storyCards,...hubCards.slice(0,1)].join('');
    window.AISON_ENHANCE_NEWS_VISUALS?.(root);
    const relatedSection=root.closest('.article-related'),container=root.parentElement,head=container?.querySelector('.article-related-head');
    if(relatedSection&&container&&!container.querySelector('details.reader-collapsible')){const details=document.createElement('details');details.className='reader-collapsible related-details';const summary=document.createElement('summary');summary.textContent='相關報道與主線追蹤';container.insertBefore(details,head||root);details.append(summary,...[head,root].filter(Boolean));}
  }
  async function render(){
    if(document.body?.dataset.page!=='article')return;
    const n=currentStory();if(!n)return;
    addStyles();renderHeroVisual(n);renderSourceCard(n);collapseSupplementary(document.querySelector('#articleBody'));
    try{
      const [rows,registry]=await Promise.all([loadIndex(),loadRegistry().catch(()=>({topics:[],storylines:[]}))]);
      renderTimeline(n,rows,registry);collapseSupplementary(document.querySelector('#articleBody'));renderRelated(n,rows,registry);
    }catch(error){console.warn('AIson article context enhancement unavailable',error)}
  }
  const start=()=>requestAnimationFrame(()=>requestAnimationFrame(render));
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();


/* Keep the article's single, structured 30-second quick read from trust.js. */
(() => {
  function initArticleLabels(){
    if(document.body?.dataset.page!=='article')return;
    document.body.classList.add('b2-ready');
    const relatedTitle=document.querySelector('.article-related-head h2');
    if(relatedTitle)relatedTitle.textContent='跟住睇呢條主線';
    const relatedLabel=document.querySelector('.article-related-head .mini-label');
    if(relatedLabel)relatedLabel.textContent='FOLLOW THE SIGNAL';
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(initArticleLabels,0),{once:true});else setTimeout(initArticleLabels,0);
})();

/* ===== AIson Concept C — article layer (2026-11-23) ===== */
(() => {
  'use strict';
  try {
    if (document.body?.dataset.page !== 'article') return;
    if (!document.querySelector('link[data-cc-font]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet'; link.setAttribute('data-cc-font', '1');
      link.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@600;700;900&display=swap';
      document.head.appendChild(link);
    }
    const existingProgress = document.getElementById('articleProgress');
    let bar = null;
    if (!existingProgress) {
      bar = document.createElement('div');
      bar.className = 'acc-progress'; bar.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bar);
    }
    let dismissed = false;
    try { dismissed = sessionStorage.getItem('aison-acc-subbar') === '1'; } catch {}
    const sub = document.createElement('div');
    sub.className = 'acc-subbar';
    sub.innerHTML = '<b>AIson Morning Brief</b><span>重要 AI 新聞，朝早直接送到</span><a href="https://subscribe-forms.beehiiv.com/v3/forms/418139e2-4ed2-45c5-8d7e-d01b96fcfed3" target="_blank" rel="noopener noreferrer" data-newsletter-link data-analytics-slot="article-subbar">免費訂閱</a><button type="button" aria-label="關閉訂閱提示">✕</button>';
    sub.querySelector('button').addEventListener('click', () => {
      sub.classList.remove('show');
      try { sessionStorage.setItem('aison-acc-subbar', '1'); } catch {}
      dismissed = true;
    });
    document.body.appendChild(sub);
    const article = document.getElementById('articleBody');
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - innerHeight;
      const y = scrollY;
      if (bar) bar.style.width = (total > 0 ? Math.min(100, (y / total) * 100) : 0) + '%';
      if (!dismissed && article) {
        const rect = article.getBoundingClientRect();
        const read = rect.top < innerHeight * 0.4 && rect.bottom > innerHeight * 0.6;
        sub.classList.toggle('show', read && y > 500);
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  } catch (error) {
    console.warn('AIson Concept C article layer skipped', error);
  }
})();
