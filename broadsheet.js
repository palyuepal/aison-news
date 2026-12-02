/* ===== AIson Concept D — Editorial Broadsheet front page =====
   Replaces the Concept C magazine layer. Renders the D front page
   into the signal-hero region: lead story + Morning Brief box +
   編輯精選, the full 01–10 ranking and topic sections, all in
   broadsheet style (serif, hairlines, plain-text score).
   Any failure leaves the previous design untouched. */
(() => {
  'use strict';
  const esc = (value = '') => String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
  const brief = (value = '', limit = 200) => { const s = String(value || '').replace(/\s+/g, ' ').trim(); return s.length > limit ? s.slice(0, limit).replace(/[，。；、\s]+$/, '') + '…' : s; };
  const fmtLong = value => { try { return new Intl.DateTimeFormat('zh-HK', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(String(value).slice(0, 10) + 'T00:00:00')); } catch { return String(value || ''); } };
  const url = n => 'news/' + encodeURIComponent(n.id) + '.html';
  const scoreText = n => { const s = Number(n.aisonScore); return Number.isFinite(s) && s > 0 ? '<span class="d-score">AIson 評分 ' + s.toFixed(1) + '</span>' : ''; };
  const subscribeUrl = () => { try { return (window.AISON_SITE || {}).newsletter?.subscribeUrl || 'https://aison-news.beehiiv.com/'; } catch { return 'https://aison-news.beehiiv.com/'; } };

  const CLUSTERS = [
    { name: '政策・私隱・法律', re: /政策|監管|私隱|數據|版權|法律|治理/ },
    { name: '安全與研究', re: /安全|研究|科學|網絡/ },
    { name: '算力與基建', re: /算力|基建|晶片|硬件/ },
    { name: '產品與開源', re: /產品|開源|工具|創作|應用/ }
  ];

  function storyBlock(n) {
    return '<a class="d-story" href="' + url(n) + '">' +
      '<div class="d-kick">' + esc(n.category || 'AI NEWS') + scoreText(n) + '</div>' +
      '<h3>' + esc(n.title) + '</h3><p>' + esc(brief(n.excerpt || n.summary, 120)) + '</p>' +
      '<div class="d-meta">' + esc(n.readTime || '完整報道') + ' · ' + esc(n.sourceLabel || 'AIson 編輯部') + '</div></a>';
  }

  function topicSections(news) {
    const used = new Set();
    const groups = CLUSTERS.map(c => {
      const items = news.filter(n => c.re.test(String(n.category || '') + ' ' + (n.tags || []).join(' ')) && !used.has(n.id)).slice(0, 3);
      items.forEach(n => used.add(n.id));
      return { name: c.name, items };
    }).filter(g => g.items.length);
    const rest = news.filter(n => !used.has(n.id));
    if (rest.length) groups.push({ name: '其他重點', items: rest.slice(0, 3) });
    if (!groups.length) return '';
    return '<div class="d-secgrid">' + groups.map(g =>
      '<section><h2 class="d-sec-h">' + esc(g.name) + '</h2>' + g.items.map(storyBlock).join('') + '</section>'
    ).join('') + '</div>';
  }

  function init() {
    if (document.body?.dataset.page !== 'home') return;
    const news = (window.AISON_NEWS || []).slice().sort((a, b) => (Number(a.rank) || 999) - (Number(b.rank) || 999));
    if (news.length < 3) return;
    const root = document.getElementById('v6SignalHero');
    if (!root) return;
    const lead = news[0];

    /* Masthead dateline + issue number */
    const dateText = fmtLong(lead.date);
    const issue = '第 ' + String(lead.date || '').replace(/-/g, '') + ' 期';
    document.querySelectorAll('[data-d-date]').forEach(el => { el.textContent = dateText; });
    document.querySelectorAll('[data-d-issue]').forEach(el => { el.textContent = issue; });

    const take = lead.take ? '<p class="d-take"><strong>編輯判斷：</strong>' + esc(brief(lead.take, 210)) + '</p>' : '';
    root.innerHTML =
      '<div class="d-wrap">' +
        '<div class="d-front">' +
          '<section class="d-lead">' +
            '<div class="d-kick">' + esc(lead.category || 'AI NEWS') + scoreText(lead) + '</div>' +
            '<h2><a href="' + url(lead) + '" data-analytics-event="home_story_open" data-analytics-content="' + esc(lead.id) + '" data-analytics-slot="broadsheet_lead" data-analytics-rank="1">' + esc(lead.title) + '</a></h2>' +
            '<p class="d-deck">' + esc(brief(lead.excerpt || lead.summary, 150)) + '</p>' +
            '<p class="d-body">' + esc(brief(lead.summary || lead.excerpt, 330)) + '</p>' + take +
            '<a class="d-readmore" href="' + url(lead) + '">閱讀完整報道 →</a>' +
            '<div class="d-byline">AIson 編輯部 · ' + esc(lead.readTime || '完整報道') + ' · 資料來源：' + esc(lead.sourceLabel || '官方來源') + (lead.verified ? ' · 已核實' : '') + '</div>' +
          '</section>' +
          '<aside class="d-side">' +
            '<div class="d-briefbox"><h2>Morning Brief 晨報</h2><p>每日早上，一封電郵讀完今日重點。免費訂閱，隨時取消。</p>' +
            '<form data-d-brief-form><input type="email" required placeholder="你的電郵" aria-label="電郵"><button type="submit">訂閱</button></form>' +
            '<div class="d-brief-note">亦可直接到下方訂閱區完成登記。</div></div>' +
            '<h2 class="d-sec-t">編輯精選</h2>' + news.slice(1, 3).map(storyBlock).join('') +
          '</aside>' +
        '</div>' +
        '<h2 class="d-sec-h">今日排行榜 01–' + String(news.length).padStart(2, '0') + '</h2>' +
        '<ol class="d-ranklist">' + news.map(n =>
          '<li><span class="n">' + String(n.rank).padStart(2, '0') + '</span><a href="' + url(n) + '">' + esc(n.title) + '</a>' +
          (Number(n.aisonScore) ? '<span class="rs">評分 ' + Number(n.aisonScore).toFixed(1) + '</span>' : '') + '</li>').join('') + '</ol>' +
        topicSections(news) +
      '</div>';

    root.hidden = false;
    document.body.classList.add('d-ready');
    document.body.classList.remove('b2-ready', 'cc-ready');

    const form = root.querySelector('[data-d-brief-form]');
    form?.addEventListener('submit', e => {
      e.preventDefault();
      window.open(subscribeUrl(), '_blank', 'noopener');
    });

    const sectionHead = document.querySelector('#today .section-head');
    if (sectionHead) {
      const label = sectionHead.querySelector('.mini-label'), title = sectionHead.querySelector('h2');
      if (label) label.textContent = 'BROWSE BY CATEGORY';
      if (title) title.textContent = '按分類睇今日新聞';
    }
  }

  try {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 40), { once: true });
    else setTimeout(init, 40);
  } catch (error) {
    console.warn('AIson Broadsheet layer skipped', error);
  }
})();
