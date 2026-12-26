(() => {
  const esc=(s='')=>String(s).replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
  const fmt=value=>{
    if(!value)return '';
    const raw=String(value).trim();
    const d=/^\d{4}-\d{2}-\d{2}/.test(raw)?new Date(raw.slice(0,10)+'T00:00:00+08:00'):new Date(raw);
    if(Number.isNaN(d.getTime()))return raw;
    try{return new Intl.DateTimeFormat('zh-HK',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch{return raw}
  };
  function render(){
    const root=document.querySelector('#correctionsList'),count=document.querySelector('#correctionsCount');
    if(!root)return;
    if(typeof window.AISON_CORRECTIONS==='undefined'){
      if(count)count.textContent='—';
      root.innerHTML='<div class="corrections-empty"><b>暫時未能載入更正紀錄</b><p>請重新整理頁面，或稍後再試。</p></div>';
      return;
    }
    const rows=Array.isArray(window.AISON_CORRECTIONS)?window.AISON_CORRECTIONS:[];
    if(count)count.textContent=String(rows.length);
    if(!rows.length){
      root.innerHTML='<div class="corrections-empty"><b>目前未有已公開更正紀錄</b><p>如日後有實質事實修正，AIson 會保留更正日期、原因與受影響文章。</p></div>';
      return;
    }
    root.innerHTML=rows.map(item=>`<article class="correction-entry"><small>${esc(fmt(item.updatedAt||item.date))} · ${esc(item.category||'AI 新聞')}</small><h2>${esc(item.title||'')}</h2><p>${esc(item.correctionNote||'')}</p>${item.id?`<a href="news/${encodeURIComponent(item.id)}.html">查看已更新文章 →</a>`:''}</article>`).join('');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})();
