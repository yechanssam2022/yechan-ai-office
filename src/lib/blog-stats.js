/**
 * 블로그 통계 집계 도우미
 * ------------------------------------------------------------
 * blog_daily_stats 의 일별 행을 받아 일별/주별/월별 시리즈로 묶고,
 * 실제(actual) / 추정(estimated) 비중과 주간 보고서를 계산합니다.
 * 모든 계산은 브라우저에서 즉시 수행됩니다.
 */

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toKey(date) {
  const d = new Date(date);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function mondayOf(date) {
  const d = startOfDay(date);
  return addDays(d, -((d.getDay() + 6) % 7));
}

export function parseKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '-';
  return n.toLocaleString('ko-KR');
}

export function formatRate(rate, digits = 1) {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return '-';
  const fixed = Math.abs(rate) >= 100 ? rate.toFixed(0) : rate.toFixed(digits);
  return (rate > 0 ? '+' : '') + fixed + '%';
}

export function growth(current, previous) {
  const c = Number(current) || 0;
  const p = Number(previous) || 0;
  if (p === 0) return { diff: c, rate: c === 0 ? 0 : null };
  return { diff: c - p, rate: ((c - p) / p) * 100 };
}

export function buildDailyMap(rows) {
  const map = new Map();
  (rows || []).forEach((row) => {
    if (!row || !row.stat_date) return;
    map.set(String(row.stat_date).slice(0, 10), row);
  });
  return map;
}

const FIELDS = ['views', 'visits', 'unique_visitors', 'search_inflow', 'main_inflow'];

function emptyBucket() {
  return {
    views: 0, visits: 0, unique_visitors: 0, search_inflow: 0, main_inflow: 0,
    daysWithData: 0, actualDays: 0, estimatedDays: 0, rows: [],
  };
}

function addRow(bucket, row) {
  FIELDS.forEach((field) => {
    if (field === 'unique_visitors') return;
    bucket[field] += Number(row[field]) || 0;
  });
  bucket.unique_visitors = Math.max(bucket.unique_visitors, Number(row.unique_visitors) || 0);
  bucket.daysWithData += 1;
  if (row.data_source === 'estimated') bucket.estimatedDays += 1;
  else bucket.actualDays += 1;
  bucket.rows.push(row);
}

function finishBucket(bucket, meta) {
  let mix = 'none';
  if (bucket.daysWithData > 0) {
    if (bucket.estimatedDays === 0) mix = 'actual';
    else if (bucket.actualDays === 0) mix = 'estimated';
    else mix = 'mixed';
  }
  return Object.assign({
    views: null, visits: null, unique_visitors: null, search_inflow: null, main_inflow: null,
  }, meta, bucket, { mix, hasData: bucket.daysWithData > 0 });
}

/**
 * 일별/주별/월별 시리즈
 * @param {Array} rows blog_daily_stats 행
 * @param {{period?: 'day'|'week'|'month', count?: number, endDate?: Date}} options
 */
export function aggregate(rows, options = {}) {
  const period = options.period || 'day';
  const count = options.count || (period === 'day' ? 14 : period === 'week' ? 8 : 6);
  const endDate = options.endDate ? new Date(options.endDate) : new Date();
  const map = buildDailyMap(rows);
  const series = [];

  if (period === 'day') {
    const end = startOfDay(endDate);
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = addDays(end, -i);
      const key = toKey(d);
      const row = map.get(key);
      const bucket = emptyBucket();
      if (row) addRow(bucket, row);
      series.push(finishBucket(bucket, {
        key,
        startKey: key,
        endKey: key,
        label: (d.getMonth() + 1) + '/' + d.getDate(),
        longLabel: (d.getMonth() + 1) + '월 ' + d.getDate() + '일',
        date: d,
      }));
    }
    return series;
  }

  if (period === 'week') {
    const lastMonday = mondayOf(endDate);
    for (let i = count - 1; i >= 0; i -= 1) {
      const start = addDays(lastMonday, -7 * i);
      const end = addDays(start, 6);
      const bucket = emptyBucket();
      for (let j = 0; j < 7; j += 1) {
        const row = map.get(toKey(addDays(start, j)));
        if (row) addRow(bucket, row);
      }
      series.push(finishBucket(bucket, {
        key: toKey(start),
        startKey: toKey(start),
        endKey: toKey(end),
        label: (start.getMonth() + 1) + '/' + start.getDate(),
        longLabel: (start.getMonth() + 1) + '월 ' + start.getDate() + '일 ~ ' + (end.getMonth() + 1) + '월 ' + end.getDate() + '일',
        date: start,
        partial: toKey(end) >= toKey(endDate),
      }));
    }
    return series;
  }

  // month
  const base = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
  for (let i = count - 1; i >= 0; i -= 1) {
    const start = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    const bucket = emptyBucket();
    for (let j = 1; j <= end.getDate(); j += 1) {
      const row = map.get(toKey(new Date(start.getFullYear(), start.getMonth(), j)));
      if (row) addRow(bucket, row);
    }
    series.push(finishBucket(bucket, {
      key: toKey(start).slice(0, 7),
      startKey: toKey(start),
      endKey: toKey(end),
      label: String(start.getFullYear()).slice(2) + '.' + pad2(start.getMonth() + 1),
      longLabel: start.getFullYear() + '년 ' + (start.getMonth() + 1) + '월',
      date: start,
      partial: toKey(end) >= toKey(endDate),
    }));
  }
  return series;
}

export function isoWeekNumber(date) {
  const d = startOfDay(date);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayNr = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const diff = target - firstThursday;
  return 1 + Math.round(diff / (7 * 86400000));
}

/**
 * 주간 보고서 (월요일~일요일)
 */
export function buildWeeklyReports(rows, options = {}) {
  const limit = options.limit || 8;
  const now = options.now ? new Date(options.now) : new Date();
  const series = aggregate(rows, { period: 'week', count: limit + 1, endDate: now });
  const reports = [];

  for (let i = 1; i < series.length; i += 1) {
    const week = series[i];
    if (!week.hasData) continue;
    if (week.partial && !options.includePartial) continue;
    const prev = series[i - 1];
    const end = parseKey(week.endKey);
    const start = parseKey(week.startKey);
    reports.push({
      key: start.getFullYear() + '-W' + pad2(isoWeekNumber(start)),
      startKey: week.startKey,
      endKey: week.endKey,
      label: week.longLabel,
      start,
      end,
      totals: {
        views: week.views,
        visits: week.visits,
        unique_visitors: week.unique_visitors,
        search_inflow: week.search_inflow,
        main_inflow: week.main_inflow,
      },
      growth: {
        views: growth(week.views, prev.hasData ? prev.views : null),
        visits: growth(week.visits, prev.hasData ? prev.visits : null),
        search_inflow: growth(week.search_inflow, prev.hasData ? prev.search_inflow : null),
      },
      daysWithData: week.daysWithData,
      actualDays: week.actualDays,
      estimatedDays: week.estimatedDays,
      mix: week.mix,
      bestDay: week.rows.slice().sort((a, b) => (b.views || 0) - (a.views || 0))[0] || null,
      partial: week.partial,
    });
  }

  return reports.reverse();
}

/**
 * 가장 최근 확정 데이터와 그 이전 데이터 비교 (KPI 카드용)
 */
export function latestSnapshot(rows, now = new Date()) {
  const sorted = (rows || [])
    .filter((r) => r && r.stat_date)
    .slice()
    .sort((a, b) => String(b.stat_date).localeCompare(String(a.stat_date)));
  const todayKey = toKey(now);
  const finished = sorted.filter((r) => String(r.stat_date).slice(0, 10) < todayKey);
  const latest = finished[0] || sorted[0] || null;
  if (!latest) {
    return { latest: null, previous: null, isToday: false };
  }
  const previous = sorted.find((r) => String(r.stat_date).slice(0, 10) < String(latest.stat_date).slice(0, 10)) || null;
  return {
    latest,
    previous,
    isToday: String(latest.stat_date).slice(0, 10) === todayKey,
    delta: {
      views: growth(latest.views, previous ? previous.views : null),
      visits: growth(latest.visits, previous ? previous.visits : null),
      unique_visitors: growth(latest.unique_visitors, previous ? previous.unique_visitors : null),
      search_inflow: growth(latest.search_inflow, previous ? previous.search_inflow : null),
    },
  };
}

export function topPosts(posts, limit = 5) {
  return (posts || [])
    .slice()
    .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0))
    .slice(0, limit);
}

export function normalizeTitle(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\-_·,.!?()[\]{}'"“”‘’「」『』:;~…]/g, '')
    .trim();
}

const STOP_WORDS = new Set(['아이', '우리', '위한', '대한', '어떻게', '무엇', '정말', '이렇게', '그리고', '하는', '있는', '없는', '부터', '까지', '기초']);

export function titleTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^0-9a-zA-Z가-힣ㄱ-ㅎㅏ-ㅣ\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

/**
 * 중복 주제 검사: 기존 게시글·추천 이력과 겹치는지 확인
 * @returns {{duplicate: boolean, reason: string, match: object|null, score: number}}
 */
export function findDuplicateTopic(topicTitle, posts = [], recommendations = []) {
  const target = normalizeTitle(topicTitle);
  if (!target) return { duplicate: false, reason: '', match: null, score: 0 };
  const targetTokens = titleTokens(topicTitle);

  const pool = [];
  posts.forEach((p) => pool.push({ kind: '게시글', title: p.title, url: p.post_url, status: 'published' }));
  recommendations.forEach((r) => {
    if (r.status === 'skipped') return;
    pool.push({ kind: '추천 이력', title: r.topic_title, status: r.status });
  });

  let best = null;
  let bestScore = 0;

  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    const normalized = normalizeTitle(item.title);
    if (!normalized || !target) continue;
    if (normalized === target) {
      return { duplicate: true, reason: '같은 제목이 이미 있어요.', match: item, score: 1 };
    }
    const tokens = titleTokens(item.title);
    if (!tokens.length || !targetTokens.length) continue;
    let common = 0;
    targetTokens.forEach((t) => {
      if (tokens.some((o) => o === t || (o.length > 2 && t.length > 2 && (o.includes(t) || t.includes(o))))) common += 1;
    });
    const score = common / Math.min(targetTokens.length, tokens.length);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (bestScore >= 0.7) {
    return { duplicate: true, reason: '비슷한 주제가 이미 있어요.', match: best, score: bestScore };
  }
  return { duplicate: false, reason: '', match: bestScore > 0.35 ? best : null, score: bestScore };
}
