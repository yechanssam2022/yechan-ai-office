/**
 * 블로그 관리 비서 전용 뷰 (느린학습자 배움연구소)
 *  - 일별/주별/월별 추이 차트, 실제(actual) / 추정(estimated) 구분
 *  - 인기글, 중복 방지 추천 주제, 주간 보고서 아카이브
 */
import { APP_CONFIG } from '../config.js';
import { uuid } from '../lib/store.js';
import {
  aggregate, buildWeeklyReports, latestSnapshot, topPosts, toKey,
  formatNumber, formatRate, findDuplicateTopic,
} from '../lib/blog-stats.js';
import { formatDateTimeKo } from '../lib/date-parser.js';
import { escapeHtml, emptyState, openModal, confirmModal, toast, sourceBadge } from '../lib/ui.js';

const TABS = [
  { id: 'dashboard', label: '대시보드' },
  { id: 'posts', label: '인기글' },
  { id: 'topics', label: '추천 주제' },
  { id: 'reports', label: '주간 보고서' },
];

const METRICS = {
  views: { label: '조회수', color: '#2f7d72' },
  visits: { label: '방문횟수', color: '#6a7fc1' },
  search_inflow: { label: '검색 유입', color: '#c98a4b' },
};

function metricValue(bucket, metric) {
  const value = bucket ? bucket[metric] : null;
  return value === null || value === undefined ? 0 : Number(value);
}

function drawChart(canvas, series, metric) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(rect.width, 280);
  const height = Math.max(rect.height, 180);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pad = { left: 40, right: 14, top: 18, bottom: 30 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const values = series.map((s) => metricValue(s, metric));
  const rawMax = Math.max.apply(null, values.concat([1]));
  const step = Math.pow(10, Math.floor(Math.log10(rawMax || 1)));
  const niceMax = Math.ceil((rawMax * 1.15) / step) * step;

  ctx.font = '11px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(120, 96, 76, 0.12)';
  ctx.fillStyle = '#9a8877';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + (innerH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    const value = Math.round(niceMax - (niceMax / 4) * i);
    ctx.textAlign = 'right';
    ctx.fillText(formatNumber(value), pad.left - 8, y);
  }

  const n = Math.max(series.length, 1);
  const slot = innerW / n;
  const barW = Math.min(slot * 0.58, 42);

  series.forEach((item, index) => {
    const value = metricValue(item, metric);
    const x = pad.left + slot * index + slot / 2;
    const barH = niceMax === 0 ? 0 : (value / niceMax) * innerH;
    const y = pad.top + innerH - barH;

    if (!item.hasData) {
      ctx.fillStyle = 'rgba(150, 130, 110, 0.18)';
      ctx.fillRect(x - barW / 2, pad.top + innerH - 3, barW, 3);
    } else {
      const baseColor = item.mix === 'actual' ? '#2f7d72' : item.mix === 'estimated' ? '#d9b06a' : '#8fae9f';
      const gradient = ctx.createLinearGradient(0, y, 0, pad.top + innerH);
      gradient.addColorStop(0, baseColor);
      gradient.addColorStop(1, baseColor + '55');
      ctx.fillStyle = gradient;
      const radius = Math.min(6, barW / 2);
      const bottom = pad.top + innerH;
      ctx.beginPath();
      ctx.moveTo(x - barW / 2, bottom);
      ctx.lineTo(x - barW / 2, y + radius);
      ctx.quadraticCurveTo(x - barW / 2, y, x - barW / 2 + radius, y);
      ctx.lineTo(x + barW / 2 - radius, y);
      ctx.quadraticCurveTo(x + barW / 2, y, x + barW / 2, y + radius);
      ctx.lineTo(x + barW / 2, bottom);
      ctx.closePath();
      ctx.fill();

      if (item.mix === 'mixed' || item.mix === 'estimated') {
        ctx.strokeStyle = item.mix === 'estimated' ? '#c99a4d' : '#7f9a8c';
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (n <= 10) {
        ctx.fillStyle = '#6b5949';
        ctx.textAlign = 'center';
        ctx.fillText(formatNumber(value), x, Math.max(y - 8, 10));
      }
    }

    const labelEvery = Math.ceil(n / (width < 420 ? 6 : 10));
    if (index % labelEvery === 0 || index === n - 1) {
      ctx.fillStyle = item.mix === 'estimated' ? '#b08d4e' : '#8a7869';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, x, height - 12);
    }
  });
}

function kpiCard(label, value, delta, source, unit) {
  const rate = delta ? formatRate(delta.rate) : '-';
  const direction = delta && Number.isFinite(delta.rate) ? (delta.rate > 0 ? 'up' : delta.rate < 0 ? 'down' : 'flat') : 'flat';
  return '<div class="kpi-card">' +
      '<span class="kpi-label">' + escapeHtml(label) + '</span>' +
      '<strong class="kpi-value">' + formatNumber(value) + '<small>' + escapeHtml(unit || '') + '</small></strong>' +
      '<div class="kpi-foot">' +
        '<span class="kpi-delta ' + direction + '">' + (direction === 'up' ? '▲ ' : direction === 'down' ? '▼ ' : '') + escapeHtml(rate) + '</span>' +
        sourceBadge(source) +
      '</div>' +
    '</div>';
}

function postsTable(posts, limit) {
  const items = limit ? posts.slice(0, limit) : posts;
  return '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>순위</th><th>글 제목</th><th>분류</th><th class="num">조회수</th></tr></thead>' +
      '<tbody>' + items.map((post, index) => '<tr>' +
        '<td class="rank">' + (index + 1) + '</td>' +
        '<td class="post-title">' + (post.post_url
          ? '<a href="' + escapeHtml(post.post_url) + '" target="_blank" rel="noopener">' + escapeHtml(post.title) + '</a>'
          : escapeHtml(post.title)) + '</td>' +
        '<td>' + (post.category ? '<span class="badge badge-muted">' + escapeHtml(post.category) + '</span>' : '-') + '</td>' +
        '<td class="num">' + formatNumber(post.views) + '</td>' +
      '</tr>').join('') + '</tbody>' +
    '</table></div>';
}

export function createBlogView(app) {
  let container = null;
  let tab = app.blogTab || 'dashboard';
  let period = 'day';
  let metric = 'views';
  let topicFilter = 'all';
  let pendingNotice = '';

  function rows() {
    return app.state.blog_daily_stats || [];
  }

  function posts() {
    return app.state.blog_posts || [];
  }

  function recommendations() {
    return app.state.blog_topic_recommendations || [];
  }

  function reports() {
    return buildWeeklyReports(rows(), { limit: 12, now: new Date() });
  }

  function renderShell() {
    if (!container) return;
    const snapshot = latestSnapshot(rows(), new Date());
    const latestText = snapshot.latest
      ? (snapshot.isToday ? '오늘 실시간' : formatDateTimeKo(snapshot.latest.stat_date + 'T00:00:00', { year: false, weekday: false }).replace(/ \d{2}:\d{2}$/, '')) + ' 기준'
      : '데이터 없음';

    container.innerHTML =
      '<div class="blog-view">' +
        '<div class="blog-banner">' +
          '<div class="blog-id">' +
            '<span class="blog-logo">📊</span>' +
            '<div><strong>' + escapeHtml(APP_CONFIG.blogName) + '</strong>' +
            '<span>네이버 블로그 · 크리에이터 어드바이저 데이터</span></div>' +
          '</div>' +
          '<div class="blog-status">' + sourceBadge(snapshot.latest ? snapshot.latest.data_source : 'none') +
            '<span>' + escapeHtml(latestText) + '</span></div>' +
        '</div>' +
        '<div class="segmented blog-tabs">' +
          TABS.map((t) => '<button type="button" data-blog-tab="' + t.id + '" class="' + (tab === t.id ? 'active' : '') + '">' + t.label + '</button>').join('') +
        '</div>' +
        '<div id="blog-body" class="blog-body"></div>' +
      '</div>';

    container.querySelectorAll('[data-blog-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.getAttribute('data-blog-tab');
        app.blogTab = tab;
        renderShell();
      });
    });

    renderBody();
  }

  function renderBody() {
    const body = container.querySelector('#blog-body');
    if (!body) return;
    if (tab === 'dashboard') renderDashboard(body);
    else if (tab === 'posts') renderPosts(body);
    else if (tab === 'topics') renderTopics(body);
    else renderReports(body);
  }

  function renderDashboard(body) {
    const snapshot = latestSnapshot(rows(), new Date());
    if (!snapshot.latest) {
      body.innerHTML = emptyState('📈', '아직 블로그 통계가 없어요', '피클이 크리에이터 어드바이저에서 확인한 수치를 이곳에 쌓아 줄게요.');
      return;
    }
    const latest = snapshot.latest;
    const series = aggregate(rows(), { period, count: period === 'day' ? 14 : period === 'week' ? 8 : 6, endDate: new Date() });
    const todayKey = toKey(new Date());
    const todayRow = rows().find((r) => r.stat_date === todayKey);
    const recent = rows().slice().sort((a, b) => String(b.stat_date).localeCompare(String(a.stat_date))).slice(0, 7);

    body.innerHTML =
      '<div class="kpi-grid">' +
        kpiCard('조회수', latest.views, snapshot.delta.views, latest.data_source) +
        kpiCard('방문횟수', latest.visits, snapshot.delta.visits, latest.data_source) +
        kpiCard('순방문자', latest.unique_visitors, snapshot.delta.unique_visitors, latest.data_source) +
        kpiCard('검색 유입', latest.search_inflow, snapshot.delta.search_inflow, latest.data_source) +
      '</div>' +
      '<p class="kpi-note">' + escapeHtml(formatDateTimeKo(latest.stat_date + 'T00:00:00', { year: false, weekday: true }).replace(/ \d{2}:\d{2}$/, '')) +
        ' 확정 데이터 · 이전 확정일 대비' + (todayRow ? ' · 오늘 실시간 조회수 ' + formatNumber(todayRow.views) : '') + '</p>' +
      '<div class="card chart-card">' +
        '<div class="card-head">' +
          '<div><h3>방문자·조회수 추이</h3><p>실제 수집은 진하게, 추정치는 점선으로 표시해요.</p></div>' +
          '<div class="chart-controls">' +
            '<div class="segmented mini" data-period-group>' +
              '<button type="button" data-period="day" class="' + (period === 'day' ? 'active' : '') + '">일별</button>' +
              '<button type="button" data-period="week" class="' + (period === 'week' ? 'active' : '') + '">주별</button>' +
              '<button type="button" data-period="month" class="' + (period === 'month' ? 'active' : '') + '">월별</button>' +
            '</div>' +
            '<div class="segmented mini" data-metric-group>' +
              Object.keys(METRICS).map((key) => '<button type="button" data-metric="' + key + '" class="' + (metric === key ? 'active' : '') + '">' + METRICS[key].label + '</button>').join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="chart-box"><canvas id="blog-chart"></canvas></div>' +
        '<div class="chart-legend">' +
          '<span><i style="background:#2f7d72"></i>실제</span>' +
          '<span><i style="background:#d9b06a"></i>추정</span>' +
          '<span><i style="background:#8fae9f"></i>혼합</span>' +
          '<span class="legend-note">순방문자는 일별 최대값으로 집계해요</span>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><div><h3>최근 기록</h3><p>날짜별 확정·추정 상태를 함께 확인하세요.</p></div></div>' +
        '<div class="table-wrap"><table class="data-table compact">' +
          '<thead><tr><th>날짜</th><th class="num">조회수</th><th class="num">방문</th><th class="num">순방문</th><th class="num">검색</th><th>구분</th></tr></thead>' +
          '<tbody>' + recent.map((row) => '<tr>' +
            '<td>' + escapeHtml(String(row.stat_date).slice(5).replace('-', '/')) + '</td>' +
            '<td class="num">' + formatNumber(row.views) + '</td>' +
            '<td class="num">' + formatNumber(row.visits) + '</td>' +
            '<td class="num">' + formatNumber(row.unique_visitors) + '</td>' +
            '<td class="num">' + formatNumber(row.search_inflow) + '</td>' +
            '<td>' + sourceBadge(row.data_source) + '</td>' +
          '</tr>').join('') + '</tbody>' +
        '</table></div>' +
      '</div>' +
      '<div class="note-card">' +
        '<strong>데이터 구분 안내</strong>' +
        '<p>' + (app.demo
          ? '지금은 데모 모드예요. 11/28 확정 수치 외의 과거 값은 화면 미리보기용 <b>추정치</b>이며 실제 블로그 수치가 아니에요. Supabase 연결 후 피클이 실제 데이터를 채우면 그대로 대체됩니다.'
          : '네이버는 블로그 통계를 외부에 열어 주는 공식 API를 제공하지 않아요. 피클이 크리에이터 어드바이저 화면에서 확인한 값을 <b>실제(actual)</b>로, 확인하지 못해 추정한 값을 <b>추정(estimated)</b>으로 기록해요.') +
        '</p>' +
      '</div>';

    const canvas = body.querySelector('#blog-chart');
    drawChart(canvas, series, metric);

    body.querySelectorAll('button[data-period]').forEach((btn) => {
      btn.addEventListener('click', () => { period = btn.getAttribute('data-period'); renderBody(); });
    });
    body.querySelectorAll('button[data-metric]').forEach((btn) => {
      btn.addEventListener('click', () => { metric = btn.getAttribute('data-metric'); renderBody(); });
    });
  }

  function renderPosts(body) {
    const items = topPosts(posts(), 30);
    const syncedAt = items.length ? items[0].last_synced_at : null;
    body.innerHTML =
      '<div class="view-toolbar">' +
        '<div class="toolbar-info">' + (syncedAt ? '최근 동기화 ' + escapeHtml(formatDateTimeKo(syncedAt)) : '동기화 기록 없음') + '</div>' +
        '<button type="button" class="btn ghost small" id="add-post">+ 게시글 기록</button>' +
      '</div>' +
      (items.length
        ? '<div class="card"><div class="card-head"><div><h3>인기글 순위</h3><p>크리에이터 어드바이저 실시간 조회수 기준으로 정렬했어요.</p></div></div>' + postsTable(items) + '</div>'
        : emptyState('📝', '아직 게시글 기록이 없어요', '피클이 크리에이터 어드바이저에서 인기글을 확인해 채워 줄게요.')) +
      '<div class="note-card"><strong>조회수 표기 안내</strong><p>실시간 순위의 숫자는 크리에이터 어드바이저가 보여 주는 실시간 조회수예요. 누적 조회수와는 달라요.</p></div>';

    const add = body.querySelector('#add-post');
    if (add) add.addEventListener('click', () => openPostModal(app));
  }

  function renderTopics(body) {
    const all = recommendations();
    const filtered = topicFilter === 'all' ? all : all.filter((r) => r.status === topicFilter);
    const statusLabel = { suggested: '제안됨', accepted: '수락됨', published: '게시됨', skipped: '건너뜀' };
    const statusKind = { suggested: 'info', accepted: 'actual', published: 'actual', skipped: 'muted' };

    body.innerHTML =
      '<form class="card topic-form" id="topic-form">' +
        '<div class="card-head"><div><h3>새 추천 주제</h3><p>기존 글·추천 이력과 겹치면 저장되지 않아요.</p></div>' + sourceBadge('actual') + '</div>' +
        '<label class="field"><span>주제</span><input name="topic_title" required maxlength="160" placeholder="예: 수학 문장제에서 자주 막히는 유형 5가지"></label>' +
        '<label class="field"><span>타깃 키워드 (쉼표로 구분)</span><input name="target_keywords" placeholder="문장제, 수학, 경계선지능"></label>' +
        '<label class="field"><span>추천 이유</span><textarea name="rationale" rows="2" placeholder="어떤 데이터를 근거로 추천하는지 적어 주세요."></textarea></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>데이터 근거</span><select name="data_basis"><option value="actual">실제 데이터</option><option value="estimated">추정</option></select></label>' +
          '<div class="field align-end"><button type="submit" class="btn primary">추천 추가</button></div>' +
        '</div>' +
        '<p class="form-notice" id="topic-notice">' + escapeHtml(pendingNotice) + '</p>' +
      '</form>' +
      '<div class="segmented mini topic-filter">' +
        [['all', '전체'], ['suggested', '제안됨'], ['accepted', '수락됨'], ['published', '게시됨'], ['skipped', '건너뜀']]
          .map(([value, label]) => '<button type="button" data-topic-filter="' + value + '" class="' + (topicFilter === value ? 'active' : '') + '">' + label + '</button>').join('') +
      '</div>' +
      (filtered.length ? filtered.map((rec) => {
        const dup = findDuplicateTopic(rec.topic_title, posts(), all.filter((x) => x.id !== rec.id));
        return '<article class="card topic-item" data-rec="' + escapeHtml(rec.id) + '">' +
            '<div class="topic-head">' +
              '<h4>' + escapeHtml(rec.topic_title) + '</h4>' +
              '<span class="badge badge-' + (statusKind[rec.status] || 'muted') + '">' + (statusLabel[rec.status] || rec.status) + '</span>' +
            '</div>' +
            '<p class="topic-reason">' + escapeHtml(rec.rationale || '추천 이유가 기록되지 않았어요.') + '</p>' +
            '<div class="topic-keywords">' + (rec.target_keywords || []).map((k) => '<span class="chip tiny">#' + escapeHtml(k) + '</span>').join('') +
              (dup.duplicate ? '<span class="badge badge-warn">기존 글과 유사</span>' : '') + '</div>' +
            '<div class="topic-foot">' +
              '<span class="meta-line">' + sourceBadge(rec.data_basis) + ' ' + escapeHtml(formatDateTimeKo(rec.created_at, { year: false })) + '</span>' +
              '<div class="topic-actions">' +
                (rec.status !== 'accepted' && rec.status !== 'published' ? '<button type="button" class="btn ghost tiny" data-rec-action="accepted">수락</button>' : '') +
                (rec.status !== 'published' ? '<button type="button" class="btn ghost tiny" data-rec-action="published">게시됨</button>' : '') +
                (rec.status !== 'skipped' ? '<button type="button" class="btn ghost tiny" data-rec-action="skipped">건너뜀</button>' : '') +
                '<button type="button" class="btn ghost tiny danger-text" data-rec-action="delete">삭제</button>' +
              '</div>' +
            '</div>' +
          '</article>';
      }).join('') : emptyState('💡', '추천 주제가 없어요', '위에서 새 주제를 추가해 보세요.'));

    body.querySelectorAll('[data-topic-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        topicFilter = btn.getAttribute('data-topic-filter');
        renderBody();
      });
    });

    const form = body.querySelector('#topic-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const title = String(data.get('topic_title') || '').trim();
      if (!title) return;
      const check = findDuplicateTopic(title, posts(), recommendations());
      if (check.duplicate) {
        pendingNotice = '중복: ' + check.match.kind + ' "' + check.match.title + '"과(와) 겹쳐요. 다른 주제로 바꿔 주세요.';
        renderBody();
        return;
      }
      pendingNotice = '';
      const keywords = String(data.get('target_keywords') || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      try {
        await app.store.save('blog_topic_recommendations', {
          id: uuid(),
          topic_title: title,
          target_keywords: keywords,
          rationale: String(data.get('rationale') || '').trim(),
          status: 'suggested',
          data_basis: data.get('data_basis'),
          created_at: new Date().toISOString(),
        });
        app.toast('추천 주제를 추가했어요.', 'success');
        renderBody();
      } catch (err) {
        toast('저장하지 못했어요: ' + err.message, 'error');
      }
    });

    body.querySelectorAll('[data-rec-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const article = btn.closest('[data-rec]');
        const id = article.getAttribute('data-rec');
        const action = btn.getAttribute('data-rec-action');
        if (action === 'delete') {
          const yes = await confirmModal({ title: '추천 주제 삭제', message: '이 추천 주제를 삭제할까요?', confirmText: '삭제', danger: true });
          if (!yes) return;
          try {
            await app.store.remove('blog_topic_recommendations', id);
            app.toast('삭제했어요.', 'success');
          } catch (err) {
            toast('삭제하지 못했어요: ' + err.message, 'error');
          }
          return;
        }
        try {
          await app.store.patch('blog_topic_recommendations', id, { status: action });
          app.toast('상태를 바꿨어요.', 'success');
        } catch (err) {
          toast('바꾸지 못했어요: ' + err.message, 'error');
        }
      });
    });
  }

  function renderReports(body) {
    const list = reports();
    if (!list.length) {
      body.innerHTML = emptyState('🗒️', '아직 주간 보고서가 없어요', '일주일치 데이터가 쌓이면 월요일~일요일 기준으로 자동 정리돼요.');
      return;
    }
    const top = topPosts(posts(), 3);
    const recs = recommendations();
    body.innerHTML =
      '<div class="reports-head"><p>일요일 밤(월~일 기준)에 맞춰 자동으로 정리되는 주간 보고서예요. 실제·추정 비중을 함께 표시합니다.</p></div>' +
      list.map((report) => {
        const g = report.growth.views;
        const direction = g && Number.isFinite(g.rate) ? (g.rate > 0 ? 'up' : g.rate < 0 ? 'down' : 'flat') : 'flat';
        const reportText = [
          '[' + APP_CONFIG.blogName + '] 주간 보고서',
          report.label,
          '조회수 ' + formatNumber(report.totals.views) + ' (' + formatRate(g ? g.rate : null) + ')',
          '방문횟수 ' + formatNumber(report.totals.visits) + ' / 순방문자 ' + formatNumber(report.totals.unique_visitors),
          '검색 유입 ' + formatNumber(report.totals.search_inflow),
          '데이터: 실제 ' + report.actualDays + '일 / 추정 ' + report.estimatedDays + '일',
          top.length ? '인기글: ' + top.map((p) => p.title).join(' / ') : '',
        ].filter(Boolean).join('\n');
        return '<article class="card report-card">' +
            '<div class="report-head">' +
              '<div><h3>' + escapeHtml(report.label) + (report.partial ? ' <span class="badge badge-muted">진행 중</span>' : '') + '</h3>' +
                '<p>' + escapeHtml(report.key) + ' · 데이터 ' + report.daysWithData + '일</p></div>' +
              sourceBadge(report.mix) +
            '</div>' +
            '<div class="report-metrics">' +
              '<div><span>조회수</span><strong>' + formatNumber(report.totals.views) + '</strong><em class="' + direction + '">' + formatRate(g ? g.rate : null) + '</em></div>' +
              '<div><span>방문횟수</span><strong>' + formatNumber(report.totals.visits) + '</strong><em>' + formatRate(report.growth.visits.rate) + '</em></div>' +
              '<div><span>순방문자</span><strong>' + formatNumber(report.totals.unique_visitors) + '</strong><em>일별 최대</em></div>' +
              '<div><span>검색 유입</span><strong>' + formatNumber(report.totals.search_inflow) + '</strong><em>' + formatRate(report.growth.search_inflow.rate) + '</em></div>' +
            '</div>' +
            '<details class="report-detail">' +
              '<summary>자세히 보기</summary>' +
              '<div class="report-detail-body">' +
                '<p><b>최고 조회일</b> ' + (report.bestDay ? escapeHtml(report.bestDay.stat_date) + ' · ' + formatNumber(report.bestDay.views) + '회' : '-') + '</p>' +
                '<p><b>데이터 구성</b> 실제 ' + report.actualDays + '일 / 추정 ' + report.estimatedDays + '일</p>' +
                '<p><b>인기글 상위 (전체 기간)</b></p>' +
                '<ol class="mini-list">' + (top.length ? top.map((p) => '<li>' + escapeHtml(p.title) + '</li>').join('') : '<li>기록 없음</li>') + '</ol>' +
                '<p><b>추천 주제 현황</b> 제안 ' + recs.filter((r) => r.status === 'suggested').length +
                  ' · 수락 ' + recs.filter((r) => r.status === 'accepted').length +
                  ' · 게시 ' + recs.filter((r) => r.status === 'published').length + '</p>' +
                '<button type="button" class="btn ghost small" data-copy-report="' + encodeURIComponent(reportText) + '">보고서 복사</button>' +
              '</div>' +
            '</details>' +
          '</article>';
      }).join('');

    body.querySelectorAll('[data-copy-report]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = decodeURIComponent(btn.getAttribute('data-copy-report'));
        try {
          await navigator.clipboard.writeText(text);
          toast('보고서를 복사했어요.', 'success');
        } catch (err) {
          toast('복사할 수 없어요. 길게 눌러 선택해 주세요.', 'error');
        }
      });
    });
  }

  return {
    mount(target) {
      container = target;
      renderShell();
    },
    update() {
      if (!container) return;
      const snapshot = latestSnapshot(rows(), new Date());
      const latestText = snapshot.latest ? formatDateTimeKo(snapshot.latest.stat_date + 'T00:00:00', { year: false, weekday: false }).replace(/ \d{2}:\d{2}$/, '') + ' 기준' : '데이터 없음';
      const status = container.querySelector('.blog-status');
      if (status) status.innerHTML = sourceBadge(snapshot.latest ? snapshot.latest.data_source : 'none') + '<span>' + escapeHtml(latestText) + '</span>';
      renderBody();
    },
    destroy() {
      container = null;
    },
  };
}

function openPostModal(app) {
  const modal = openModal({
    title: '게시글 기록 추가',
    subtitle: '크리에이터 어드바이저에서 확인한 인기글을 기록해 두세요.',
    content:
      '<form class="form" id="post-form">' +
        '<label class="field"><span>글 제목</span><input name="title" required maxlength="200"></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>분류</span><input name="category" maxlength="30" placeholder="예: 수학"></label>' +
          '<label class="field"><span>조회수</span><input name="views" type="number" min="0" value="0"></label>' +
        '</div>' +
        '<label class="field"><span>글 주소 (선택)</span><input name="post_url" type="url" placeholder="https://blog.naver.com/..."></label>' +
      '</form>',
    footer: '<span></span><div class="foot-right"><button type="button" class="btn ghost" data-close>취소</button>' +
      '<button type="button" class="btn primary" id="save-post">저장</button></div>',
  });
  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);
  // Enter/Return으로 폼이 제출되면 페이지가 새로고침되며 기록이 사라집니다.
  modal.body.querySelector('#post-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const saveBtn = modal.footer.querySelector('#save-post');
    if (saveBtn) saveBtn.click();
  });
  modal.footer.querySelector('#save-post').addEventListener('click', async () => {
    const data = new FormData(modal.body.querySelector('#post-form'));
    const title = String(data.get('title') || '').trim();
    if (!title) { toast('글 제목을 적어 주세요.'); return; }
    try {
      await app.store.save('blog_posts', {
        id: uuid(),
        post_url: String(data.get('post_url') || '').trim() || null,
        title,
        category: String(data.get('category') || '').trim(),
        published_date: null,
        views: Number(data.get('views') || 0),
        inflow_keywords: [],
        last_synced_at: new Date().toISOString(),
      });
      modal.close();
      app.toast('게시글을 기록했어요.', 'success');
    } catch (err) {
      toast('저장하지 못했어요: ' + err.message, 'error');
    }
  });
}
