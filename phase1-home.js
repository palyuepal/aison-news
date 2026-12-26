/* AIson phase 1 (2026-12-08): fill the answer band and the lead deep-read
   strip on the homepage from today's top story. */
(() => {
  function init() {
    const news = (window.AISON_NEWS || []).slice().sort((a, b) => (Number(a.rank) || 99999) - (Number(b.rank) || 99999));
    if (!news.length) return;
    const editorial = window.AISON_EDITORIAL || {};
    const leadId = editorial.date === news[0].date && Array.isArray(editorial.top3Ids) ? editorial.top3Ids[0] : '';
    const lead = (leadId && news.find(n => n.id === leadId)) || news[0];
    if (!lead) return;
    const esc = (v = '') => String(v).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
    const isBroadsheet = document.body?.classList.contains('d-ready') || !!document.getElementById('v6SignalHero');
    if (isBroadsheet) {
      const band = document.getElementById('answerBand');
      if (band) band.hidden = true;
      const deep = document.getElementById('leadDeepread');
      if (deep) deep.hidden = true;
      return;
    }
    const band = document.getElementById('answerBand');
    if (band) {
      const lineEl = document.getElementById('answerLine');
      if (lineEl) lineEl.textContent = lead.title || '';
      const impact = (lead.hkImpact || [])[0] || '';
      const impactEl = document.getElementById('answerImpact');
      if (impactEl) {
        if (impact) impactEl.textContent = '對香港：' + impact;
        else impactEl.remove();
      }
      band.hidden = false;
    }
    const deep = document.getElementById('leadDeepread');
    const impacts = Array.isArray(lead.hkImpact) ? lead.hkImpact.filter(Boolean) : [];
    if (deep && (lead.take || impacts.length)) {
      const takeEl = document.getElementById('leadTake');
      if (takeEl) {
        if (lead.take) takeEl.textContent = lead.take;
        else takeEl.closest('.lead-deepread-block')?.setAttribute('hidden', '');
      }
      const ul = document.getElementById('leadImpact');
      if (ul) {
        if (impacts.length) ul.innerHTML = impacts.map(x => '<li>' + esc(x) + '</li>').join('');
        else ul.closest('.lead-deepread-block')?.setAttribute('hidden', '');
      }
      deep.hidden = false;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
