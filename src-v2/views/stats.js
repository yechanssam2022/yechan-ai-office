/**
 * 탭 3 — 콘텐츠 · 숫자
 */
import { APP_CONFIG } from '../config.js';
import { escapeHtml, icon, countLabel, mdLabel, hmLabel, dueInfo, todayKeyKST } from '../ui.js';

function niceMax(value) {
  const v = Math.max(100, Number(value) || 0);
  if (v <= 500) return Math.ceil(v / 100) * 100;
  return Math.ceil(v / 250) * 250;
}

export function chartSvg(rows) {
  const data = (rows || []).map((r) => ({ date: r.stat_date, label: mdLabel(r.stat_date), v: Number(r.views) || 0 }));
  if (!data.length) return '<div class="chart-empty">표시할 실측 데이터가 없어요.</div>';
  const W = 620;
  const H = 190;
  const padL = 36;
  const padR = 12;
  const padT = 20;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const max = niceMax(Math.max.apply(null, data.map((d) => d.v)));
  const step = plotW / data.length;
  const barW = Math.max(8, Math.min(26, step * 0.56));
  const yOf = (v) => padT + plotH - (v / max) * plotH;

  let grid = '';
  [0, 0.5, 1].forEach((ratio) => {
    const y = padT + plotH - ratio * plotH;
    grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#EDE4D4" stroke-width="1"' + (ratio === 0 ? '' : ' stroke-dasharray="3 4"') + '/>';
    grid += '<text x="' + (padL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" class="ch-axis">' + countLabel(Math.round(max * ratio)) + '</text>';
  });

  let bars = '';
  let labels = '';
  data.forEach((d, i) => {
    const cx = padL + step * i + step / 2;
    const y = yOf(d.v);
    const h = Math.max(2, padT + plotH - y);
    const last = i === data.length - 1;
    bars += '<g><title>' + escapeHtml(d.date) + ' · 조회 ' + countLabel(d.v) + '</title>' +
      '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(7, barW / 2).toFixed(1) + '" fill="' + (last ? '#9278DD' : '#CBBDF2') + '"/>' +
      (last ? '<text x="' + cx.toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle" class="ch-val">' + countLabel(d.v) + '</text>' : '') +
      '</g>';
    labels += '<text x="' + cx.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" class="ch-axis">' + escapeHtml(d.label) + '</text>';
  });

  return '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="블로그 일별 조회수 최근 추이">' +
    grid + bars + labels + '</svg>';
}

function queueItems(state) {
  const out = [];
  (state.tasks || []).forEach((t) => {
    if (!/\[블로그\]/.test(t.title || '')) return;
    if (t.status === '완료') return;
    const data = t.result_data && typeof t.result_data === 'object' ? t.result_data : {};
    out.push({
      title: String(t.title).replace(/^\[블로그\]\s*/, ''),
      status: t.status || '대기',
      due: typeof data.due_date === 'string' ? data.due_date : '',
      board: typeof data.board === 'string' ? data.board : '',
      dueAt: typeof data.due_date === 'string' ? data.due_date : '9999-99-99',
    });
  });
  out.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return out.slice(0, 4);
}

function statusClass(status) {
  if (status === '진행 중') return 'q-progress';
  if (status === '검토 대기') return 'q-review';
  return 'q-wait';
}

export function renderStats(state) {
  const snap = APP_CONFIG.snapshots;
  const s = state.stats;
  const loading = !s || s.loading;
  const todayKey = todayKeyKST();

  const blogStats = s && Array.isArray(s.stats) && s.stats.length
    ? s.stats
    : snap.blogStats.map((r) => ({ stat_date: r[0], views: r[1], visits: r[2] }));
  const statsLive = Boolean(s && s.statsLive);
  const postsCount = s && typeof s.postsCount === 'number' ? s.postsCount : snap.blog.posts;
  const recs = s && Array.isArray(s.recs) ? s.recs : [];
  const home = s && s.homepage ? s.homepage : {
    visits: snap.homepage.visits, todayVisits: snap.homepage.todayVisits,
    resourceClicks: snap.homepage.resourceClicks, totalEvents: snap.homepage.totalEvents,
    live: false, asOf: snap.homepage.asOf, errorStatus: 0,
  };
  const homeLive = Boolean(home.live);

  const latest = blogStats.length ? blogStats[blogStats.length - 1] : null;
  const queue = queueItems(state);

  const homeTag = homeLive ? '<span class="tag tag-live">실시간</span>' : '<span class="tag tag-snap">스냅샷</span>';
  const homeSrc = homeLive
    ? 'Supabase homepage_events 실시간 집계 · ' + escapeHtml(hmLabel(home.fetchedAt) || '방금') + ' 기준 · 누적 이벤트 ' + countLabel(home.totalEvents) + '건'
    : '기준 ' + escapeHtml(home.asOf || snap.homepage.asOf) + ' · ' + escapeHtml(snap.homepage.note) + (home.errorStatus ? ' (응답 ' + home.errorStatus + ')' : '');

  const queueHtml = queue.length
    ? queue.map((q) => {
        const due = dueInfo(q.due, todayKey);
        return '<li class="queue-row">' +
          '<span class="q-status ' + statusClass(q.status) + '">' + escapeHtml(q.status) + '</span>' +
          '<div class="q-main"><b>' + escapeHtml(q.title) + '</b>' +
            '<small>' + (q.board ? escapeHtml(q.board) + ' · ' : '') + (due ? '마감 ' + escapeHtml(due.dateLabel) + ' (' + escapeHtml(due.short) + ')' : '마감일 없음') + '</small></div>' +
        '</li>';
      }).join('')
    : '<li class="li-empty">대기 중인 발행 항목이 없어요.</li>';

  const recsHtml = recs.length
    ? '<ul class="rec-list">' + recs.slice(0, 3).map((r) =>
        '<li><span class="rec-dot"></span><span>' + escapeHtml(r.topic_title) + '</span></li>').join('') + '</ul>'
    : '<p class="muted-line">제안 상태로 남아 있는 추천 주제가 없어요.</p>';

  const errBanner = s && s.error
    ? '<div class="inline-error" role="alert"><span>일부 숫자를 새로 불러오지 못했어요: ' + escapeHtml(s.error) + '</span><button type="button" class="mini-btn" data-action="refresh-stats">다시 시도</button></div>'
    : '';

  return '<div class="page stats-page">' +
    '<div class="page-head">' +
      '<div class="ph-text"><h2>콘텐츠 · 숫자</h2><p>블로그 · 인스타 · 홈페이지의 지금 숫자를 한곳에서 봐요.</p></div>' +
      '<div class="stats-tools">' +
        '<span class="src-pill">' + icon('clock') + (s && s.updatedAt ? '마지막 갱신 ' + escapeHtml(hmLabel(s.updatedAt)) : '갱신 대기') + '</span>' +
        '<button type="button" class="refresh-btn' + (loading ? ' is-loading' : '') + '" data-action="refresh-stats"' + (loading ? ' disabled' : '') + '>' + icon('refresh') + (loading ? '불러오는 중' : '새로고침') + '</button>' +
      '</div>' +
    '</div>' +
    errBanner +

    '<div class="stat-grid">' +

      '<article class="stat-card sc-lav">' +
        '<header class="sc-head"><span class="cic mini lav">' + icon('note') + '</span><h3>블로그</h3><span class="tag tag-snap">스냅샷</span></header>' +
        '<div class="stat-nums">' +
          '<div class="big"><b>' + countLabel(snap.blog.neighbors) + '</b><span>이웃</span></div>' +
          '<div class="big"><b>' + countLabel(postsCount) + '</b><span>공개 글</span></div>' +
        '</div>' +
        '<p class="src">기준 ' + escapeHtml(snap.blog.asOf) + ' · ' + escapeHtml(snap.blog.note) + (s && typeof s.postsCount === 'number' ? ' (지금 ' + s.postsCount + '편)' : '') + '</p>' +
      '</article>' +

      '<article class="stat-card sc-peach">' +
        '<header class="sc-head"><span class="cic mini peach">' + icon('heart') + '</span><h3>인스타 <small>' + escapeHtml(snap.instagram.handle) + '</small></h3><span class="tag tag-snap">스냅샷</span></header>' +
        '<div class="stat-nums">' +
          '<div class="big"><b>' + countLabel(snap.instagram.followers) + '</b><span>팔로워</span></div>' +
          '<div class="big small"><b>' + escapeHtml(snap.instagram.display) + '</b><span>겉표기</span></div>' +
        '</div>' +
        '<p class="src">기준 ' + escapeHtml(snap.instagram.asOf) + ' · ' + escapeHtml(snap.instagram.note) + '</p>' +
      '</article>' +

      '<article class="stat-card sc-mint">' +
        '<header class="sc-head"><span class="cic mini mint">' + icon('home') + '</span><h3>홈페이지</h3>' + homeTag + '</header>' +
        '<div class="stat-nums">' +
          '<div class="big"><b>' + countLabel(home.visits) + '</b><span>누적 방문</span></div>' +
          '<div class="big"><b>' + countLabel(home.todayVisits) + '</b><span>오늘 방문</span></div>' +
          '<div class="big"><b>' + countLabel(home.resourceClicks) + '</b><span>자료 클릭</span></div>' +
        '</div>' +
        '<p class="src">' + homeSrc + '</p>' +
      '</article>' +

      '<article class="stat-card sc-butter chart-card">' +
        '<header class="sc-head"><span class="cic mini butter">' + icon('chart') + '</span><h3>블로그 일별 조회 추이</h3>' +
          '<span class="tag ' + (statsLive ? 'tag-live' : 'tag-snap') + '">' + (statsLive ? '실시간 DB' : '스냅샷') + ' · 실측</span></header>' +
        chartSvg(blogStats) +
        '<p class="src">최근 ' + blogStats.length + '개 실제 집계일' + (latest ? ' · 최신 ' + escapeHtml(latest.stat_date) + ' (' + countLabel(latest.views) + '회)' : '') +
          ' · 출처 blog_daily_stats(data_source=actual) · 방문/조회가 기록된 날만 있어 날짜 사이 간격이 있어요.</p>' +
      '</article>' +

      '<article class="stat-card sc-lav queue-card">' +
        '<header class="sc-head"><span class="cic mini lav">' + icon('list') + '</span><h3>다음 발행 큐</h3><span class="tag ' + (s ? 'tag-live' : 'tag-snap') + '">' + (s ? '실시간 DB' : '불러오는 중') + '</span></header>' +
        '<ul class="queue-list">' + (loading && !s ? '<li class="li-empty">불러오는 중…</li>' : queueHtml) + '</ul>' +
        '<div class="rec-block"><h4>추천 주제 <small>제안 상태</small></h4>' + (loading && !s ? '<p class="muted-line">불러오는 중…</p>' : recsHtml) + '</div>' +
        '<p class="src">출처 tasks · blog_topic_recommendations (실시간)</p>' +
      '</article>' +

    '</div>' +
  '</div>';
}
