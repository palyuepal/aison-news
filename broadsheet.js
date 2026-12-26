/* ===== AIson Concept D — Editorial Broadsheet front page =====
   Replaces the Concept C magazine layer. Renders the D front page
   into the signal-hero region: lead story + Morning Brief guide box +
   編輯精選 and the full ranking as a one-line index, all in
   broadsheet style (serif, hairlines, plain-text score).
   No topic sections: every story gets exactly one full showing plus
   one index line on this page — front page for ranks 01–03, the
   #today 一覽 grid for the rest.
   Any failure leaves the previous design untouched. */
(() => {
  'use strict';
  const esc = (value = '') => String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
  const brief = (value = '', limit = 200) => { const s = String(value || '').replace(/\s+/g, ' ').trim(); return s.length > limit ? s.slice(0, limit).replace(/[，。；、\s]+$/, '') + '…' : s; };
  const fmtLong = value => {
    try {
      const raw = String(value || '').trim();
      if (!raw) return '';
      const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(raw + 'T00:00:00+08:00') : new Date(raw);
      if (Number.isNaN(d.getTime())) return raw;
      return new Intl.DateTimeFormat('zh-HK', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(d);
    } catch { return String(value || ''); }
  };
  const url = n => 'news/' + encodeURIComponent(n.id) + '.html';
  const scoreText = n => { const s = Number(n.aisonScore); return n.aisonScore != null && n.aisonScore !== '' && Number.isFinite(s) && s >= 0 && s <= 10 ? '<span class="d-score">AIson 評分 ' + s.toFixed(1) + '/10</span>' : ''; };
  function storyBlock(n) {
    return '<a class="d-story" href="' + url(n) + '">' +
      '<div class="d-kick">' + esc(n.category || 'AI NEWS') + scoreText(n) + '</div>' +
      '<h3>' + esc(n.title) + '</h3><p>' + esc(brief(n.excerpt || n.summary, 120)) + '</p>' +
      '<div class="d-meta">' + esc(n.readTime || '完整報道') + ' · ' + esc(n.sourceLabel || 'AIson 編輯部') + '</div></a>';
  }
  function orderedNews() {
    const rows = (window.AISON_NEWS || []).slice().sort((a, b) => (Number(a.rank) || 99999) - (Number(b.rank) || 99999));
    const editorial = window.AISON_EDITORIAL || {};
    if (rows[0] && editorial.date === rows[0].date && Array.isArray(editorial.top3Ids) && editorial.top3Ids.length) {
      const byId = new Map(rows.map(n => [n.id, n]));
      const top = editorial.top3Ids.map(id => byId.get(id)).filter(Boolean);
      if (top.length) {
        const topSet = new Set(top.map(n => n.id));
        return [...top, ...rows.filter(n => !topSet.has(n.id))];
      }
    }
    return rows;
  }

  function init() {
    try {
      if (document.body?.dataset.page !== 'home') return;
      const news = orderedNews();
      if (!news.length) return;
      const root = document.getElementById('v6SignalHero');
      if (!root) return;
      const lead = news[0];

      /* Masthead dateline + issue number */
      const dateText = fmtLong(lead.date);
      const issue = '第 ' + String(lead.date || '').replace(/-/g, '') + ' 期';
      document.querySelectorAll('[data-d-date]').forEach(el => { el.textContent = dateText; });
      document.querySelectorAll('[data-d-issue]').forEach(el => { el.textContent = issue; });

      const take = lead.take ? '<p class="d-take"><strong>編輯判斷：</strong>' + esc(brief(lead.take, 210)) + '</p>' : '';
      const impacts = Array.isArray(lead.hkImpact) ? lead.hkImpact.filter(Boolean).slice(0, 3) : [];
      const impactHtml = impacts.length ? '<div class="d-impact"><strong>對香港嘅影響</strong><ul>' + impacts.map(x => '<li>' + esc(brief(x, 120)) + '</li>').join('') + '</ul></div>' : '';
      const picks = news.slice(1, 3);
      root.innerHTML =
        '<div class="d-wrap">' +
          '<div class="d-front">' +
            '<section class="d-lead">' +
              '<div class="d-kick">' + esc(lead.category || 'AI NEWS') + scoreText(lead) + '</div>' +
              '<h2><a href="' + url(lead) + '" data-analytics-event="home_story_open" data-analytics-content="' + esc(lead.id) + '" data-analytics-slot="broadsheet_lead" data-analytics-rank="1">' + esc(lead.title) + '</a></h2>' +
              '<p class="d-deck">' + esc(brief(lead.excerpt || lead.summary, 150)) + '</p>' +
              '<p class="d-body">' + esc(brief(lead.summary || lead.excerpt, 330)) + '</p>' + take + impactHtml +
              '<a class="d-readmore" href="' + url(lead) + '">閱讀完整報道 →</a>' +
              '<div class="d-byline">AIson 編輯部 · ' + esc(lead.readTime || '完整報道') + ' · 資料來源：' + esc(lead.sourceLabel || '官方來源') + (lead.verified ? ' · 已核實' : '') + '</div>' +
            '</section>' +
            '<aside class="d-side">' +
              (picks.length ? '<h2 class="d-sec-t">編輯精選</h2>' + picks.map(storyBlock).join('') : '') +
            '</aside>' +
          '</div>' +
          '<h2 class="d-sec-h">今日排行榜 01–' + String(news.length).padStart(2, '0') + '</h2>' +
          '<ol class="d-ranklist">' + news.map((n, idx) =>
            '<li><span class="n">' + String(n.rank || idx + 1).padStart(2, '0') + '</span><a href="' + url(n) + '">' + esc(n.title) + '</a>' +
            (n.aisonScore != null && n.aisonScore !== '' && Number.isFinite(Number(n.aisonScore)) ? '<span class="rs">評分 ' + Number(n.aisonScore).toFixed(1) + '</span>' : '') + '</li>').join('') + '</ol>' +
        '</div>';

      root.hidden = false;
      document.body.classList.add('d-ready');
      document.body.classList.remove('v6-ready', 'v6-motion', 'b2-ready', 'b2-major-day', 'b2-normal-day', 'cc-ready');
      const legacyHero = document.querySelector('main > .editorial-feature');
      if (legacyHero) legacyHero.setAttribute('aria-hidden', 'true');

      const sectionHead = document.querySelector('#today .section-head');
      if (sectionHead) {
        const label = sectionHead.querySelector('.mini-label'), title = sectionHead.querySelector('h2');
        if (label) label.textContent = '最新要聞';
        if (title) title.textContent = news.length > 3 ? '更多重點報道' : '今日全部報道';
        const existingNote = sectionHead.parentElement?.querySelector('.d-today-note');
        const noteText = news.length > 3
          ? '第 01–03 名全文見頭版；呢度係第 04 名起嘅重點報道，可按分類篩選。'
          : '可按分類篩選今日全部重點報道。';
        if (existingNote) existingNote.textContent = noteText;
        else if (sectionHead.parentElement) {
          const note = document.createElement('p');
          note.className = 'd-today-note';
          note.textContent = noteText;
          sectionHead.after(note);
        }
      }
    } catch (error) {
      console.warn('AIson Broadsheet layer skipped', error);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
