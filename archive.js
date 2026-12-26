(() => {
  const PAGE_SIZE=20;
  const $=(s,r=document)=>r.querySelector(s);
  const esc=(s='')=>String(s).replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
  const fmt=s=>{try{const raw=String(s||'').trim();if(!raw)return '';const d=/^\d{4}-\d{2}-\d{2}$/.test(raw)?new Date(raw+'T00:00:00+08:00'):new Date(raw);if(Number.isNaN(d.getTime()))return raw;return new Intl.DateTimeFormat('zh-HK',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch{return String(s||'')}};
  const CATEGORY_VISUALS={
    'OpenAI':{icon:'◉',tone:'openai'},'Google':{icon:'G',tone:'google'},'Anthropic':{icon:'AI',tone:'anthropic'},
    'NVIDIA':{icon:'N',tone:'nvidia'},'Meta':{icon:'∞',tone:'meta'},'AI 安全':{icon:'⌁',tone:'safety'},
    'AI 晶片':{icon:'▦',tone:'chip'},'AI 政策':{icon:'⚖',tone:'policy'},'教育 AI':{icon:'✎',tone:'education'},
    'AI 工具':{icon:'✣',tone:'tools'},'產業':{icon:'◆',tone:'nvidia'},'開源':{icon:'⌘',tone:'anthropic'},
    '科學':{icon:'◎',tone:'google'},'網絡安全':{icon:'⌁',tone:'safety'},'產品':{icon:'✣',tone:'tools'},
    '醫療':{icon:'＋',tone:'education'},'醫療 AI':{icon:'＋',tone:'education'},'研究':{icon:'∑',tone:'google'},
    '創作':{icon:'✦',tone:'tools'},'AI 基建':{icon:'▦',tone:'chip'},'基建':{icon:'▦',tone:'chip'},
    '治理':{icon:'⚖',tone:'policy'},'政策':{icon:'⚖',tone:'policy'}
  };
  const categoryVisual=category=>CATEGORY_VISUALS[category]||{icon:'✦',tone:'default'};

  function loadIndex(){
    if(window.AISON_SEARCH_INDEX_PROMISE) return window.AISON_SEARCH_INDEX_PROMISE;
    const p=fetch('data/search-index.json',{cache:'no-cache'}).then(response=>{
      if(!response.ok) throw new Error(`search index ${response.status}`);
      return response.json();
    }).then(rows=>Array.isArray(rows)?rows:[]);
    window.AISON_SEARCH_INDEX_PROMISE=p;
    p.catch(()=>{if(window.AISON_SEARCH_INDEX_PROMISE===p)window.AISON_SEARCH_INDEX_PROMISE=null});
    return p;
  }

  function card(story){
    const visual=categoryVisual(story.category);
    const tags=(story.tags||[]).slice(0,3).map(tag=>`<span class="tag">${esc(tag)}</span>`).join('');
    return `<a class="news-card" href="news/${encodeURIComponent(story.id)}.html"><div class="card-leading"><span class="rank">${String(story.rank||'').padStart(2,'0')}</span><span class="card-symbol ${visual.tone}" aria-hidden="true">${visual.icon}</span></div><div><div class="card-overline"><span>${esc(story.category||'AI 新聞')}</span></div><h3>${esc(story.title)}</h3><p>${esc(story.excerpt||'')}</p><div class="meta">${tags}</div><div class="card-footer"><span>◷ ${esc(fmt(story.date))}</span><span class="card-arrow">→</span></div></div></a>`;
  }

  function bindMobileMenu(){
    const button=$('#menuBtn'),menu=$('#mobileNav');
    if(!button||!menu||button.dataset.mobileBound==='1'||button.dataset.navBound==='1'||button.dataset.archiveBound==='1') return;
    button.dataset.archiveBound='1';
    const setOpen=open=>{menu.style.display=open?'block':'none';button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'關閉選單':'開啟選單');button.textContent=open?'×':'☰'};
    setOpen(false);
    button.addEventListener('click',()=>setOpen(menu.style.display!=='block'));
    menu.addEventListener('click',event=>{if(event.target.closest('a'))setOpen(false)});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')setOpen(false)});
  }

  async function init(){
    const grid=$('#archiveGrid'),select=$('#archiveCategory'),input=$('#archiveSearch'),empty=$('#archiveEmpty'),stats=$('#archiveStats'),more=$('#archiveLoadMore');
    if(!grid||!select||!input||!empty||!stats||!more) return;
    input.dataset.archiveManaged='1';
    bindMobileMenu();
    stats.textContent='正在載入新聞索引…';
    let rows=[];
    try{rows=await loadIndex()}catch(error){
      console.error(error);
      stats.textContent='新聞索引暫時載入失敗，請稍後再試。';
      empty.textContent='暫時未能載入新聞庫。';
      empty.style.display='block';
      more.hidden=true;
      return;
    }
    rows=rows.slice().sort((a,b)=>(Number(a.rank)||999999)-(Number(b.rank)||999999));
    const categories=[...new Set(rows.map(row=>row.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-Hant'));
    select.innerHTML='<option value="全部">全部分類</option>'+categories.map(category=>`<option value="${esc(category)}">${esc(category)}</option>`).join('');
    let visible=PAGE_SIZE;

    const filtered=()=>{
      const rawQ=(input.value||'').trim(),category=select.value;
      let hits;
      if(rawQ&&window.AISON_SEARCH_QUALITY?.searchRows){
        hits=window.AISON_SEARCH_QUALITY.searchRows(rows,rawQ,rows.length);
      }else if(rawQ){
        const q=rawQ.toLowerCase();
        hits=rows.filter(row=>[row.title,row.excerpt,row.category,...(row.tags||[])].join(' ').toLowerCase().includes(q));
      }else{
        hits=rows;
      }
      return category==='全部'?hits:hits.filter(row=>row.category===category);
    };

    const render=()=>{
      const hits=filtered(),shown=hits.slice(0,visible),remaining=Math.max(0,hits.length-shown.length);
      grid.innerHTML=shown.map(card).join('');
      empty.style.display=hits.length?'none':'block';
      empty.textContent=hits.length?'':'搵唔到相關內容。可試中英文品牌名、常見別名或較短關鍵字。';
      stats.textContent=hits.length?`共 ${hits.length} 篇 · 已顯示 ${shown.length} 篇 · ${categories.length} 個分類`:`0 篇結果 · ${categories.length} 個分類`;
      more.hidden=!remaining;
      more.textContent=remaining?`載入更多（尚餘 ${remaining} 篇）`:'已顯示全部';
    };

    let timer;
    input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{visible=PAGE_SIZE;render()},70)});
    select.addEventListener('change',()=>{visible=PAGE_SIZE;render()});
    more.addEventListener('click',()=>{visible+=PAGE_SIZE;render()});
    render();
  }

  document.addEventListener('DOMContentLoaded',init);
})();
