/* AIson phase 1 (2026-12-08): fill the answer band and the lead deep-read
   strip on the homepage from today's top story. */
(() => {
  const news = (window.AISON_NEWS || []).slice().sort((a, b) => (Number(a.rank) || 999) - (Number(b.rank) || 999));
  const lead = news[0];
  if (!lead) return;
  const esc = (v = '') => String(v).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
  const band = document.getElementById('answerBand');
  if (band) {
    document.getElementById('answerLine').textContent = lead.title || '';
    const impact = (lead.hkImpact || [])[0] || '';
    const impactEl = document.getElementById('answerImpact');
    if (impact) { impactEl.textContent = '對香港：' + impact; } else { impactEl.remove(); }
    band.hidden = false;
  }
  const deep = document.getElementById('leadDeepread');
  if (deep && (lead.take || (lead.hkImpact || []).length)) {
    if (lead.take) document.getElementById('leadTake').textContent = lead.take;
    const ul = document.getElementById('leadImpact');
    ul.innerHTML = (lead.hkImpact || []).map(x => '<li>' + esc(x) + '</li>').join('');
    deep.hidden = false;
  }
})();
