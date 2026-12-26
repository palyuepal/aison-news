// Native sharing, download and link-copy controls for the daily overview card.
(() => {
  const CARD_PATH = 'assets/social/daily-latest.jpg';
  const PAGE_URL = 'https://aison.hk/#today';

  let toastTimer = null;
  function toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    clearTimeout(toastTimer);
    el.textContent = message;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  function hktToday() {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
      return `${map.year}-${map.month}-${map.day}`;
    } catch { return new Date().toISOString().slice(0, 10); }
  }

  function editionDate() {
    const latest = (window.AISON_NEWS || [])
      .slice()
      .sort((a, b) => (Number(a.rank) || 99999) - (Number(b.rank) || 99999))[0];
    return window.AISON_STATUS?.editionDate || latest?.date || hktToday();
  }

  async function cardFile() {
    const response = await fetch(CARD_PATH, { cache: 'no-store' });
    if (!response.ok) throw new Error(`card fetch failed: ${response.status}`);
    const blob = await response.blob();
    const count = window.AISON_NEWS?.length || 0;
    return new File([blob], `aison-ai-${count || 'daily'}-${editionDate()}.jpg`, { type: blob.type || 'image/jpeg' });
  }

  async function shareDailyCard() {
    const count = window.AISON_NEWS?.length || 0;
    const title = `AIson｜今日 AI ${count} 則重點 ${editionDate()}`;
    const text = `一張圖睇晒今日最重要 ${count} 件 AI 大事＋香港角度。`;
    try {
      const file = await cardFile();
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text, url: PAGE_URL });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title, text, url: PAGE_URL });
        return;
      }
      await navigator.clipboard.writeText(PAGE_URL);
      toast('已複製今日連結');
    } catch (error) {
      if (error?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(PAGE_URL);
        toast('分享未支援，已複製今日連結');
      } catch {
        window.open(CARD_PATH, '_blank', 'noopener');
      }
    }
  }

  async function downloadDailyCard() {
    try {
      const file = await cardFile();
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('已下載今日總覽圖');
    } catch {
      window.open(CARD_PATH, '_blank', 'noopener');
    }
  }

  async function copyDailyLink() {
    try {
      await navigator.clipboard.writeText(PAGE_URL);
      toast('已複製今日連結');
    } catch {
      window.prompt('複製今日連結：', PAGE_URL);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('shareDailyCard')?.addEventListener('click', shareDailyCard);
    document.getElementById('downloadDailyCard')?.addEventListener('click', downloadDailyCard);
    document.getElementById('copyDailyLink')?.addEventListener('click', copyDailyLink);
  });
})();
