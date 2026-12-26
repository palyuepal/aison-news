/* ===== AIson V7 — Modern Hong Kong Digital Broadsheet =====
   Upgrades #v6SignalHero into the 3-column broadsheet front page:
   - Lead story (01) + 16:9 editorial figure + verdict + HK impact
   - Center column: 編輯精選 (02–04)
   - Right rail: live #newsletter Beehiiv box + AIson LIVE (3 items)
   - Full 01–10 compact index underneath
   Gracefully falls back to broadsheet.js if anything fails. */
(() => {
  'use strict';

  const esc = (v = '') => String(v).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
  const brief = (v = '', limit = 160) => {
    const s = String(v || '').replace(/\s+/g, ' ').trim();
    return s.length > limit ? s.slice(0, limit).replace(/[，。；、\s]+$/, '') + '…' : s;
  };
  const hangCls = (s = '') => /^[《「『“‘（【]/.test(String(s).trim()) ? ' p-hang' : '';
  const storyUrl = n => 'news/' + encodeURIComponent(n.id) + '.html';
  const safeUrl = (u = '') => /^https?:\/\//i.test(String(u).trim()) ? String(u).trim() : '';

  const fmtHkt = iso => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return new Intl.DateTimeFormat('zh-HK', {
        timeZone: 'Asia/Hong_Kong',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d) + ' HKT';
    } catch { return ''; }
  };

  const scoreTag = n => {
    const s = Number(n.aisonScore);
    return n.aisonScore != null && n.aisonScore !== '' && Number.isFinite(s) && s >= 0 && s <= 10
      ? '<span class="v7-score">評分 ' + s.toFixed(1) + '/10</span>'
      : '';
  };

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

  function liveItems() {
    const raw = window.AISON_LIVE;
    const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : []);
    return list.slice(0, 3);
  }

  function resolveLeadImage(lead) {
    const candidate = lead.heroImage || lead.image || '';
    if (candidate && (/^https?:\/\//i.test(candidate) || candidate.startsWith('assets/') || candidate.startsWith('/assets/'))) {
      return {
        src: candidate,
        alt: lead.imageAlt || lead.title || 'AIson 今日頭條配圖',
        caption: lead.imageCaption || ('配圖來源：' + (lead.sourceLabel || 'AIson 編輯部'))
      };
    }
    return {
      src: 'assets/home-lead-hero.jpg',
      alt: 'AI 算力晶片與開源模型生態整合概念插圖',
      caption: '概念插圖：AIson 編輯部製作（當報道無專屬新聞圖時自動顯示）。'
    };
  }

  function init() {
    try {
      if (document.body?.dataset.page !== 'home') return;
      const news = orderedNews();
      if (!news.length) return;
      const root = document.getElementById('v6SignalHero');
      if (!root) return;

      const lead = news[0];
      const picks = news.slice(1, 4);
      const live = liveItems();
      const img = resolveLeadImage(lead);

      // Enhance masthead brand lockup with vermilion "AI"
      const brandEl = document.querySelector('.d-brand');
      if (brandEl && !brandEl.querySelector('.v7-ai')) {
        brandEl.innerHTML = '<span class="v7-ai">AI</span>son';
      }

      const takeHtml = lead.take
        ? '<p class="v7-lead-take"><strong>編輯判斷：</strong>' + esc(brief(lead.take, 200)) + '</p>'
        : '';

      const impacts = Array.isArray(lead.hkImpact) ? lead.hkImpact.filter(Boolean).slice(0, 3) : [];
      const impactHtml = impacts.length
        ? '<div class="v7-hk-impact"><div class="v7-hk-impact-title">對香港嘅影響</div><ul>' +
          impacts.map(x => '<li>' + esc(brief(x, 120)) + '</li>').join('') +
          '</ul></div>'
        : '';

      const picksHtml = picks.map((n, idx) =>
        '<a class="v7-pick" href="' + storyUrl(n) + '" data-analytics-event="home_story_open" data-analytics-content="' + esc(n.id) + '" data-analytics-slot="v7_pick_' + (idx + 2) + '" data-analytics-rank="' + (n.rank || idx + 2) + '">' +
          '<div class="v7-meta-line" style="margin-bottom:5px">' +
            '<span class="v7-tag">' + String(n.rank || idx + 2).padStart(2, '0') + ' · ' + esc(n.category || 'AI 要聞') + '</span>' +
            (n.verified !== false ? '<span class="v7-verified">✓ 已核實</span>' : '') +
          '</div>' +
          '<h3>' + esc(n.title) + '</h3>' +
          '<p>' + esc(brief(n.excerpt || n.summary, 110)) + '</p>' +
          '<div class="v7-pick-meta">' + esc(n.readTime || '完整報道') + ' · ' + esc(n.sourceLabel || 'AIson 編輯部') + '</div>' +
        '</a>'
      ).join('');

      const liveHtml = live.length
        ? live.map(item => {
            const href = safeUrl(item.sourceUrl) || 'live.html';
            const isBreaking = item.level === 'breaking';
            const summary = brief(item.summary || '', 110);
            return '<a class="v7-live-item" href="' + esc(href) + '"' + (safeUrl(item.sourceUrl) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
              '<div class="v7-live-meta">' +
                '<span class="v7-live-time">' + esc(fmtHkt(item.publishedAt)) + '</span>' +
                '<span class="v7-live-level ' + (isBreaking ? '' : 'update') + '">' + (isBreaking ? '重大快訊' : '最新更新') + '</span>' +
              '</div>' +
              '<h3>' + esc(item.title) + '</h3>' +
              (summary ? '<p class="v7-live-summary' + hangCls(summary) + '">' + esc(summary) + '</p>' : '') +
              '<div class="v7-live-src">' + esc(item.sourceLabel || '核實來源') + (item.verified !== false ? ' · ✓ 已核實' : '') + '</div>' +
            '</a>';
          }).join('')
        : '<p style="font-size:13px;color:var(--v7-muted)">暫時未有最新快訊，可前往完整時間線查看紀錄。</p>';

      const rankHtml = news.map((n, idx) =>
        '<li>' +
          '<span class="n">' + String(n.rank || idx + 1).padStart(2, '0') + '</span>' +
          '<a href="' + storyUrl(n) + '">' + esc(n.title) + '</a>' +
          '<span class="rs">' + (n.aisonScore != null && n.aisonScore !== '' && Number.isFinite(Number(n.aisonScore)) ? '評分 ' + Number(n.aisonScore).toFixed(1) : esc(n.readTime || '')) + '</span>' +
        '</li>'
      ).join('');

      root.innerHTML =
        '<div class="v7-wrap">' +
          '<div class="v7-front">' +
            '<article class="v7-col-lead">' +
              '<div class="v7-meta-line">' +
                '<span class="v7-tag">今日頭條 · ' + esc(lead.category || 'AI 要聞') + '</span>' +
                scoreTag(lead) +
                '<span>' + esc(lead.readTime || '完整報道') + '</span>' +
                (lead.verified !== false ? '<span class="v7-verified">✓ 已核實</span>' : '') +
              '</div>' +
              '<h2 class="v7-lead-headline"><a href="' + storyUrl(lead) + '" data-analytics-event="home_story_open" data-analytics-content="' + esc(lead.id) + '" data-analytics-slot="v7_lead" data-analytics-rank="1">' + esc(lead.title) + '</a></h2>' +
              '<p class="v7-lead-deck">' + esc(brief(lead.excerpt || lead.summary, 150)) + '</p>' +
              '<figure class="v7-lead-figure">' +
                '<div class="v7-lead-figure-frame"><img src="' + esc(img.src) + '" alt="' + esc(img.alt) + '" loading="eager" decoding="async"></div>' +
                '<figcaption>' + esc(img.caption) + '</figcaption>' +
              '</figure>' +
              takeHtml +
              impactHtml +
              '<div class="v7-lead-actions">' +
                '<a class="v7-read-btn" href="' + storyUrl(lead) + '">閱讀完整報道 →</a>' +
                '<span class="v7-byline">AIson 編輯部 · 資料來源：' + esc(lead.sourceLabel || '官方來源') + '</span>' +
              '</div>' +
            '</article>' +
            '<section class="v7-col-picks" aria-label="編輯精選">' +
              '<h2 class="v7-col-heading"><span>編輯精選</span></h2>' +
              picksHtml +
            '</section>' +
            '<aside class="v7-col-rail" aria-label="Morning Brief 與 AIson LIVE">' +
              '<div class="v7-rail-brief" id="v7RailBrief"></div>' +
              '<section aria-label="AIson LIVE 即時快訊">' +
                '<h2 class="v7-col-heading"><span class="v7-live-badge"><span class="v7-live-dot" aria-hidden="true"></span>AIson LIVE</span><a class="v7-col-link" href="live.html">完整時間線 →</a></h2>' +
                liveHtml +
              '</section>' +
            '</aside>' +
          '</div>' +
          '<div class="v7-rank-wrap">' +
            '<div class="v7-rank-head"><h2>今日排行榜 01–' + String(news.length).padStart(2, '0') + '</h2><a class="v7-col-link" href="archive.html">往期排行榜 →</a></div>' +
            '<ol class="v7-ranklist">' + rankHtml + '</ol>' +
          '</div>' +
        '</div>';

      // Relocate the live #newsletter node (with Beehiiv iframe & analytics attrs) into top of right rail
      const newsletter = document.getElementById('newsletter');
      const railBriefSlot = document.getElementById('v7RailBrief');
      if (newsletter && railBriefSlot) {
        railBriefSlot.appendChild(newsletter);
      }

      root.hidden = false;
      document.body.classList.add('v7-ready');
      document.body.classList.remove('v6-ready', 'v6-motion', 'b2-ready', 'b2-major-day', 'b2-normal-day', 'cc-ready');
    } catch (error) {
      console.warn('AIson V7 broadsheet layer skipped', error);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
