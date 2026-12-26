(() => {
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=(s='')=>String(s).replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
  const clone=value=>{try{return structuredClone(value)}catch{return JSON.parse(JSON.stringify(value))}};
  const DRAFT_KEY='aison-admin-draft';
  const original=(Array.isArray(window.AISON_NEWS)?window.AISON_NEWS:[]).map(clone);
  let hasDraft=false;
  let data=(()=>{
    try{
      const raw=localStorage.getItem(DRAFT_KEY);
      if(raw){
        const parsed=JSON.parse(raw);
        if(Array.isArray(parsed)&&parsed.every(x=>x&&typeof x==='object'&&typeof x.id==='string'&&x.id.trim())){
          hasDraft=true;
          return parsed;
        }
      }
    }catch{}
    return original.map(clone);
  })();
  let selected=data[0]?.id||'';
  let toastTimer=null;

  function toast(msg){
    const t=$('#toast');
    if(!t)return;
    clearTimeout(toastTimer);
    t.textContent=msg;
    t.classList.add('show');
    toastTimer=setTimeout(()=>t.classList.remove('show'),1800);
  }

  function setStatus(text){
    const el=$('#adminStatus');
    if(el)el.textContent=text;
  }

  function save(){
    try{
      localStorage.setItem(DRAFT_KEY,JSON.stringify(data));
      hasDraft=true;
      setStatus(`草稿已儲存在此瀏覽器 · ${data.length} 篇 · 最後修改 ${new Date().toLocaleTimeString('zh-HK',{timeZone:'Asia/Hong_Kong'})}`);
      return true;
    }catch{
      setStatus(`未能寫入瀏覽器儲存空間（資料過大或已被限制）· 請使用「匯出 JSON」備份 · ${data.length} 篇`);
      toast('瀏覽器儲存空間不足，請直接匯出 JSON');
      return false;
    }
  }

  function sortData(){
    data.sort((a,b)=>(Number(a.rank)||99999)-(Number(b.rank)||99999));
  }

  function renderList(){
    const list=$('#adminList');
    if(!list)return;
    sortData();
    list.innerHTML=data.map(n=>`<button type="button" class="admin-item ${n.id===selected?'active':''}" data-id="${esc(n.id)}"><span>${esc(String(n.rank??0).padStart(2,'0'))}</span><div><b>${esc(n.title||'')}</b><small>${esc(n.category||'未分類')} · ${n.verified?'✓ 已核實':'⚠ 未核實'}</small></div></button>`).join('');
    $$('.admin-item',list).forEach(b=>b.onclick=()=>{selected=b.dataset.id||'';render()});
  }

  function field(label,key,type='text'){
    const n=data.find(x=>x.id===selected)||{};
    const value=n[key]??'';
    if(type==='textarea')return `<label class="admin-field"><span>${esc(label)}</span><textarea data-key="${esc(key)}" rows="4">${esc(Array.isArray(value)?value.join('\n'):value)}</textarea></label>`;
    if(type==='number')return `<label class="admin-field"><span>${esc(label)}</span><input data-key="${esc(key)}" type="number" value="${esc(value)}"></label>`;
    return `<label class="admin-field"><span>${esc(label)}</span><input data-key="${esc(key)}" value="${esc(Array.isArray(value)?value.join(', '):value)}"></label>`;
  }

  function renderEditor(){
    const editor=$('#adminEditor');
    if(!editor)return;
    const n=data.find(x=>x.id===selected);
    if(!n){editor.innerHTML='<div class="empty" style="display:block">沒有文章。</div>';return}
    editor.innerHTML=`<div class="editor-head"><div><div class="mini-label">ARTICLE ${esc(String(n.rank??0).padStart(2,'0'))}</div><h2>${esc(n.title||'')}</h2></div><label class="verify-toggle"><input type="checkbox" id="verifiedToggle" ${n.verified?'checked':''}> 已核實</label></div><div class="editor-form">${field('排名','rank','number')}${field('ID / slug','id')}${field('標題','title')}${field('分類','category')}${field('標籤（逗號分隔）','tags')}${field('日期','date')}${field('閱讀時間','readTime')}${field('摘要','excerpt','textarea')}${field('30 秒睇明白','summary','textarea')}${field('發生咩事？','whatHappened','textarea')}${field('點解重要？','whyImportant','textarea')}${field('香港影響（每行一點）','hkImpact','textarea')}${field('AIson Take','take','textarea')}${field('來源名稱','sourceLabel')}${field('來源網址','sourceUrl')}</div><div class="editor-actions"><button type="button" class="primary-btn" id="saveArticle">儲存草稿</button><button type="button" class="ghost-btn" id="moveUp">↑ 提高排名</button><button type="button" class="ghost-btn" id="moveDown">↓ 降低排名</button></div>`;
    $('#verifiedToggle',editor).onchange=e=>{n.verified=e.target.checked;save();renderList()};
    $('#saveArticle',editor).onclick=()=>{
      const updates={};
      $$('[data-key]',editor).forEach(el=>{
        let v=el.value.trim();
        if(el.dataset.key==='rank')v=Number(v)||99999;
        if(el.dataset.key==='tags')v=v.split(',').map(x=>x.trim()).filter(Boolean);
        if(el.dataset.key==='hkImpact')v=v.split('\n').map(x=>x.trim()).filter(Boolean);
        updates[el.dataset.key]=v;
      });
      if(!updates.id){toast('ID / slug 不可為空');return}
      if(updates.id!==n.id && data.some(item=>item!==n&&item.id===updates.id)){toast('已有相同 ID，請用其他 slug');return}
      Object.assign(n,updates);
      selected=n.id;
      if(save())toast('已儲存草稿');
      render();
    };
    $('#moveUp',editor).onclick=()=>move(-1);
    $('#moveDown',editor).onclick=()=>move(1);
  }

  function move(dir){
    sortData();
    const i=data.findIndex(x=>x.id===selected),j=i+dir;
    if(i<0||j<0||j>=data.length)return;
    [data[i],data[j]]=[data[j],data[i]];
    data.forEach((item,idx)=>{item.rank=idx+1});
    save();
    render();
  }

  function render(){
    renderList();
    renderEditor();
  }

  async function copyText(text){
    if(navigator.clipboard?.writeText){
      try{await navigator.clipboard.writeText(text);return true}catch{}
    }
    const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();if(!ok)throw new Error('copy_failed');return true;
  }

  function download(){
    const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='news.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),500);
    toast('已下載 news.json');
  }

  $('#adminExport')?.addEventListener('click',download);
  $('#adminCopy')?.addEventListener('click',()=>{copyText(JSON.stringify(data,null,2)).then(()=>toast('已 Copy JSON')).catch(()=>toast('複製失敗，請改用匯出 JSON'))});
  $('#adminImport')?.addEventListener('change',async e=>{
    const f=e.target.files?.[0];
    if(!f)return;
    try{
      const incoming=JSON.parse(await f.text());
      if(!Array.isArray(incoming)||!incoming.length)throw new Error('empty');
      const seen=new Set();
      const valid=incoming.every(item=>{
        if(!item||typeof item!=='object'||Array.isArray(item))return false;
        const id=String(item.id||'').trim();
        if(!id||seen.has(id))return false;
        seen.add(id);
        return true;
      });
      if(!valid)throw new Error('invalid_items');
      data=incoming.map(item=>({...item,id:String(item.id).trim()}));
      selected=data[0]?.id||'';
      save();
      render();
      toast(`已匯入 ${data.length} 篇 JSON`);
    }catch{toast('JSON 格式有問題（需為含唯一 id 嘅文章陣列）')}
    finally{e.target.value=''}
  });
  $('#adminReset')?.addEventListener('click',()=>{
    if(confirm('確定還原網站目前資料？未匯出的草稿會消失。')){
      data=original.map(clone);
      selected=data[0]?.id||'';
      hasDraft=false;
      try{localStorage.removeItem(DRAFT_KEY)}catch{}
      setStatus(`已還原網站目前資料 · ${data.length} 篇（未修改）`);
      render();
      toast('已還原');
    }
  });

  setStatus(hasDraft?`已載入本機草稿 · ${data.length} 篇`:`已載入網站目前資料 · ${data.length} 篇（未修改）`);
  render();
})();
