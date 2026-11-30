/**
 * 충남 당진 송산초등학교 학사일정 (나이스 교육정보 개방 포털)
 * ------------------------------------------------------------
 *  - 공개 API(키 없음)를 브라우저에서 바로 호출합니다.
 *      https://open.neis.go.kr/hub/SchoolSchedule
 *      · mealServiceDietInfo 와 같은 서버라 Accept 헤더를 application/json 으로 보내면 500 이 납니다.
 *        (브라우저 기본값인 와일드카드 Accept 로 두면 정상 응답)
 *  - 비인증 요청은 한 번에 **최대 5건**만 돌려줍니다(list_total_count 는 실제 전체 건수).
 *      → 한 달을 5일 단위(1~5, 6~10, …, 26~말일)로 쪼개서 요청하고 합칩니다.
 *      → 그래도 5건을 넘는 창(예: 행사가 몰린 26~31일)은 list_total_count 와 받은 건수를
 *        비교해 하루씩 다시 받아 빠짐없이 채웁니다.
 *  - 토요휴업일 같은 휴업일(SBTR_DD_SC_NM === '휴업일')은 일정에서 뺍니다.
 *  - 같은 이름의 행사가 연속된 날짜에 이어지면 시작일~종료일 기간 일정 한 건으로 합칩니다.
 *    (저장할 때는 메모의 [[span:YYYY-MM-DD]] 표시를 씁니다 — 스키마 변경 없음)
 *  - 네트워크·응답 오류에도 앱이 깨지지 않도록 항상 같은 모양의 결과를 돌려줍니다.
 */
import { seoulDate } from './school-meal.js';
import { dateKey } from './date-parser.js';
import {
  stripAllMarkers, withSpanMarker, withSchoolEventMarker,
} from './schedule-utils.js';

export const SCHOOL = {
  officeCode: 'N10',       // 충청남도교육청
  schoolCode: '8291034',   // 송산초등학교
  name: '충남 당진 송산초',
  fullName: '충남 당진 송산초등학교',
};

export const SCHEDULE_API_URL = 'https://open.neis.go.kr/hub/SchoolSchedule';
export const PAGE_LIMIT = 5;        // 비인증 요청 한 번에 돌려주는 최대 건수
export const WINDOW_DAYS = 5;       // 창을 나누는 날짜 수
export const DEFAULT_START_TIME = '09:00';
export const DEFAULT_END_TIME = '10:00';

export const EMPTY_MONTH_MESSAGE = '이 달에는 나이스에 등록된 학사일정이 없어요';
export const ERROR_MESSAGE = '학사일정을 불러오지 못했어요';
export const ERROR_HINT = '잠시 뒤 다시 시도해 주세요';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function pad2(value) {
  return String(value).padStart(2, '0');
}

/** 'YYYYMMDD' 모양인지 */
function isDateKey(value) {
  return /^\d{8}$/.test(String(value || ''));
}

/** 'YYYYMMDD' → 'YYYY-MM-DD' */
export function dashedDate(key) {
  const text = String(key || '').replace(/[^0-9]/g, '');
  if (text.length !== 8) return '';
  return text.slice(0, 4) + '-' + text.slice(4, 6) + '-' + text.slice(6, 8);
}

/** 'YYYY-MM-DD' → 'YYYYMMDD' */
export function compactDate(value) {
  const text = String(value || '').replace(/[^0-9]/g, '');
  return text.length === 8 ? text : '';
}

/** 하루 더한 날짜 키 */
function nextDateKey(key) {
  const text = compactDate(key);
  if (!text) return '';
  const date = new Date(Date.UTC(Number(text.slice(0, 4)), Number(text.slice(4, 6)) - 1, Number(text.slice(6, 8))));
  date.setUTCDate(date.getUTCDate() + 1);
  return String(date.getUTCFullYear()) + pad2(date.getUTCMonth() + 1) + pad2(date.getUTCDate());
}

/** 'YYYY-MM-DD' → '12월 3일 (목)' */
export function formatEventDate(dateValue) {
  const text = compactDate(dateValue);
  if (!text) return '';
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(4, 6));
  const day = Number(text.slice(6, 8));
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return month + '월 ' + day + '일' + (WEEKDAYS[weekday] ? ' (' + WEEKDAYS[weekday] + ')' : '');
}

/** '2026년 12월' */
export function monthLabel(year, month) {
  return Number(year) + '년 ' + Number(month) + '월';
}

/**
 * 한 달을 나이스 요청 창(최대 5일)으로 쪼갭니다.
 * @returns {Array<{from:string, to:string}>} 'YYYYMMDD' 창 목록
 */
export function scheduleWindows(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!y || !m || m < 1 || m > 12) return [];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const windows = [];
  for (let day = 1; day <= lastDay; day += WINDOW_DAYS) {
    const end = Math.min(lastDay, day + WINDOW_DAYS - 1);
    windows.push({ from: String(y) + pad2(m) + pad2(day), to: String(y) + pad2(m) + pad2(end) });
  }
  return windows;
}

/** 창 하나를 하루 단위 키로 펼친다 */
function dayKeysBetween(from, to) {
  const keys = [];
  let cursor = compactDate(from);
  const last = compactDate(to);
  let guard = 0;
  while (cursor && last && cursor <= last && guard < 40) {
    keys.push(cursor);
    cursor = nextDateKey(cursor);
    guard += 1;
  }
  return keys;
}

/** 학사일정 조회 URL (한 창) */
export function scheduleUrl(from, to) {
  return SCHEDULE_API_URL +
    '?Type=json' +
    '&ATPT_OFCDC_SC_CODE=' + encodeURIComponent(SCHOOL.officeCode) +
    '&SD_SCHUL_CODE=' + encodeURIComponent(SCHOOL.schoolCode) +
    '&AA_FROM_YMD=' + compactDate(from) +
    '&AA_TO_YMD=' + compactDate(to);
}

/**
 * 나이스 응답(JSON)에서 결과 코드·전체 건수·행을 꺼냅니다.
 *  - INFO-000: 정상 · INFO-200: 해당하는 데이터 없음 · ERROR-*: 오류
 * @returns {{ code:string, message:string, total:number, rows:Array }}
 */
export function readSchedulePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { code: 'EMPTY', message: '응답이 비어 있어요', total: 0, rows: [] };
  }
  const service = payload.SchoolSchedule;
  if (!Array.isArray(service)) {
    if (payload.RESULT) {
      return {
        code: String(payload.RESULT.CODE || 'ERROR'),
        message: String(payload.RESULT.MESSAGE || ''),
        total: 0,
        rows: [],
      };
    }
    return { code: 'EMPTY', message: '학사일정 응답이 없어요', total: 0, rows: [] };
  }
  let code = 'INFO-000';
  let message = '';
  let total = 0;
  const rows = [];
  service.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    if (Array.isArray(block.head)) {
      block.head.forEach((item) => {
        if (!item) return;
        if (item.list_total_count !== undefined) total = Number(item.list_total_count) || 0;
        if (item.RESULT && item.RESULT.CODE) {
          code = String(item.RESULT.CODE);
          message = String(item.RESULT.MESSAGE || '');
        }
      });
    }
    if (Array.isArray(block.row)) rows.push.apply(rows, block.row);
  });
  return { code, message, total, rows };
}

/**
 * 휴업일(토요휴업일 등) 행인지 — 이런 날은 학사일정으로 저장하지 않습니다.
 * (공휴일·방학식처럼 실제로 챙길 일정은 그대로 둡니다.)
 */
export function isHolidayRow(row) {
  if (!row) return false;
  const name = String(row.EVENT_NM || '').trim();
  const kind = String(row.SBTR_DD_SC_NM || '').trim();
  if (name === '토요휴업일') return true;
  if (kind === '휴업일' && /휴업일/.test(name)) return true;
  return false;
}

/** 행사 이름 정리 (공백·줄바꿈) */
function cleanEventName(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/\s+/g, ' ')
    .trim();
}

/** 응답 행 → 하루 단위 행사 (휴업일 제외) */
export function eventDaysFromRows(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const days = [];
  list.forEach((row) => {
    if (!row || isHolidayRow(row)) return;
    const key = compactDate(row.AA_YMD);
    const title = cleanEventName(row.EVENT_NM);
    if (!key || !title) return;
    days.push({
      dateKey: key,
      title,
      content: cleanEventName(row.EVENT_CNTNT),
    });
  });
  // 같은 날 같은 이름이 두 번 오면 한 번만
  const seen = new Set();
  return days.filter((day) => {
    const id = day.dateKey + '@' + day.title + '@' + day.content;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * 하루 단위 행사를 같은 이름끼리 묶어 연속된 날짜를 기간 일정으로 만듭니다.
 *  - 같은 이름(과 같은 설명)이 바로 다음 날에도 이어지면 한 건으로 묶습니다.
 *  - 같은 날 다른 행사가 있어도 기간이 끊기지 않습니다 (행사별로 따로 묶음).
 */
export function mergeEventDays(days) {
  const sorted = (Array.isArray(days) ? days : [])
    .filter((day) => day && isDateKey(compactDate(day.dateKey)) && day.title);

  const groups = new Map();
  sorted.forEach((day) => {
    const key = compactDate(day.dateKey);
    const title = cleanEventName(day.title);
    const content = cleanEventName(day.content);
    const id = title + '@' + content;
    if (!groups.has(id)) groups.set(id, { title, content, keys: new Set() });
    groups.get(id).keys.add(key);
  });

  const merged = [];
  groups.forEach((group) => {
    const keys = Array.from(group.keys).sort();
    let startKey = '';
    let lastKey = '';
    keys.forEach((key) => {
      if (!lastKey) {
        startKey = key;
        lastKey = key;
        return;
      }
      if (nextDateKey(lastKey) === key) {
        lastKey = key;
        return;
      }
      merged.push({ title: group.title, content: group.content, startKey, endKey: lastKey });
      startKey = key;
      lastKey = key;
    });
    if (lastKey) merged.push({ title: group.title, content: group.content, startKey, endKey: lastKey });
  });

  return merged
    .sort((a, b) => {
      if (a.startKey !== b.startKey) return a.startKey < b.startKey ? -1 : 1;
      if (a.title !== b.title) return a.title.localeCompare(b.title);
      return a.endKey < b.endKey ? -1 : 1;
    })
    .map((item) => {
      const days = Math.max(1, Math.round((Date.parse(dashedDate(item.endKey)) - Date.parse(dashedDate(item.startKey))) / 86400000) + 1);
      return {
        title: item.title,
        content: item.content,
        startKey: item.startKey,
        endKey: item.endKey,
        startDate: dashedDate(item.startKey),
        endDate: dashedDate(item.endKey),
        days,
        isSpan: days > 1,
        dateLabel: days > 1
          ? formatEventDate(item.startKey) + ' ~ ' + formatEventDate(item.endKey)
          : formatEventDate(item.startKey),
        source: 'NEIS',
      };
    });
}

/** 응답 행 → 합쳐진 학사일정 목록 */
export function parseScheduleRows(rows) {
  return mergeEventDays(eventDaysFromRows(rows));
}

/** 같은 제목·같은 시작일이면 같은 일정으로 봅니다 (표시 문구는 빼고 비교) */
export function normalizeEventTitle(title) {
  return stripAllMarkers(String(title || '')).replace(/\s+/g, ' ').trim();
}

/** 일정 비교 열쇠: '제목@YYYY-MM-DD' */
export function eventIdentity(title, startDate) {
  const key = String(startDate || '').trim();
  const dashed = /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : dashedDate(key);
  return normalizeEventTitle(title) + '@' + dashed;
}

/** 저장된 일정의 비교 열쇠 */
export function scheduleIdentity(schedule) {
  if (!schedule) return '';
  const start = new Date(schedule.start_at);
  if (Number.isNaN(start.getTime())) return '';
  return eventIdentity(schedule.title, dateKey(start));
}

/**
 * 이미 있는 일정(제목·시작일이 같은 것)을 뺀 새 학사일정만 골라 줍니다.
 * 같은 응답 안에서 두 번 나온 행사도 한 번만 남깁니다.
 */
export function findNewEvents(items, existingSchedules) {
  const seen = new Set();
  (existingSchedules || []).forEach((schedule) => {
    const key = scheduleIdentity(schedule);
    if (key) seen.add(key);
  });
  const fresh = [];
  (items || []).forEach((item) => {
    const key = eventIdentity(item.title, item.startDate || item.startKey);
    if (!key || seen.has(key)) return;
    seen.add(key);
    fresh.push(item);
  });
  return fresh;
}

function localDateOf(dateValue, hour, minute) {
  const text = compactDate(dateValue);
  if (!text) return null;
  const date = new Date(Number(text.slice(0, 4)), Number(text.slice(4, 6)) - 1, Number(text.slice(6, 8)), hour, minute, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * 학사일정 한 건 → schedules 표에 저장할 행
 * (학교행사 표시와 기간 종료일 표시를 메모에 넣습니다 — 스키마 변경 없음)
 */
export function toScheduleRow(item, options) {
  const opts = options || {};
  const startHour = Number(opts.startHour);
  const endHour = Number(opts.endHour);
  const start = localDateOf(item.startDate || item.startKey, Number.isFinite(startHour) ? startHour : 9, 0);
  const end = localDateOf(item.startDate || item.startKey, Number.isFinite(endHour) ? endHour : 10, 0);
  if (!start || !end) return null;
  const spanEnd = item.isSpan && item.endDate && item.endDate !== item.startDate
    ? localDateOf(item.endDate, 0, 0)
    : null;
  const row = {
    title: normalizeEventTitle(item.title),
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    location: '',
    priority: 'medium',
    memo: withSchoolEventMarker(withSpanMarker(item.content || '', spanEnd), true),
    recurrence: 'none',
    remind_minutes_before: null,
    is_completed: false,
    notified_at: null,
    created_at: (opts.now instanceof Date ? opts.now : new Date()).toISOString(),
  };
  if (opts.id) row.id = opts.id;
  return row;
}

function emptyResult(meta, extra) {
  return Object.assign({
    ok: true,
    schoolName: SCHOOL.fullName,
    year: meta.year,
    month: meta.month,
    monthLabel: monthLabel(meta.year, meta.month),
    items: [],
    rows: [],
    skipped: 0,
    requests: 0,
    windows: 0,
    partial: false,
    code: 'INFO-000',
    message: '',
    emptyMessage: EMPTY_MONTH_MESSAGE,
    fetchedAt: new Date().toISOString(),
    source: 'NEIS',
  }, extra || {});
}

/** 창 하나 요청 (실패하면 throw, 결과는 readSchedulePayload 모양) */
async function requestWindow(from, to, fetchImpl, timeoutMs) {
  let controller = null;
  let timer = null;
  try {
    if (typeof AbortController === 'function') {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    const init = { cache: 'no-store' };
    // 주의: 이 서버는 Accept: application/json 헤더를 받으면 500 을 돌려줍니다.
    if (controller) init.signal = controller.signal;
    const response = await fetchImpl(scheduleUrl(from, to), init);
    if (!response || response.ok === false) {
      throw new Error('HTTP ' + (response && response.status ? response.status : 'error'));
    }
    const payload = typeof response.json === 'function' ? await response.json() : response;
    const parsed = readSchedulePayload(payload);
    if (/^ERROR/.test(parsed.code)) throw new Error(parsed.message || parsed.code);
    return parsed;
  } finally {
    if (timer) clearTimeout(timer);
    controller = null;
  }
}

/**
 * 창 하나를 끝까지 받아 옵니다.
 * 5건 상한에 잘렸으면(list_total_count > 받은 건수) 하루씩 다시 받아 빠짐없이 채웁니다.
 */
async function collectWindow(window, fetchImpl, timeoutMs) {
  const first = await requestWindow(window.from, window.to, fetchImpl, timeoutMs);
  const rows = first.rows.slice();
  let requests = 1;
  let code = first.code;
  const total = Number(first.total) || rows.length;
  if (total > rows.length && dayKeysBetween(window.from, window.to).length > 1) {
    rows.length = 0;
    const days = dayKeysBetween(window.from, window.to);
    for (let i = 0; i < days.length; i += 1) {
      const one = await requestWindow(days[i], days[i], fetchImpl, timeoutMs);
      rows.push.apply(rows, one.rows);
      requests += 1;
      if (one.code !== 'INFO-000' && one.code !== 'INFO-200') code = one.code;
    }
  }
  return { rows, requests, code, total };
}

/**
 * 한 달 학사일정 조회.
 * @param {Object} [options]
 * @param {number} [options.year] 기준 연도 (기본: 지금 · Asia/Seoul)
 * @param {number} [options.month] 기준 월 1~12 (기본: 지금)
 * @param {Function} [options.fetchImpl] 테스트용 fetch 대체
 * @param {number} [options.timeoutMs] 요청 하나의 응답 대기 시간 (기본 8초)
 * @returns {Promise<Object>} 항상 같은 모양의 결과 (절대 throw 하지 않음)
 */
export async function fetchSchoolSchedule(options) {
  const opts = options || {};
  const today = seoulDate(opts.date);
  const year = Number(opts.year) > 0 ? Math.round(Number(opts.year)) : today.year;
  let month = Number(opts.month) > 0 ? Math.round(Number(opts.month)) : today.month;
  if (month < 1) month = 1;
  if (month > 12) month = 12;
  const meta = { year, month };
  const fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!fetchImpl) {
    return emptyResult(meta, {
      ok: false,
      message: ERROR_MESSAGE,
      emptyMessage: ERROR_MESSAGE,
      error: 'fetch를 쓸 수 없어요',
    });
  }

  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 8000;
  const windows = scheduleWindows(year, month);
  if (!windows.length) {
    return emptyResult(meta, { ok: false, message: ERROR_MESSAGE, emptyMessage: ERROR_MESSAGE, error: '잘못된 연·월' });
  }

  const collected = await Promise.all(windows.map(async (window) => {
    try {
      return await collectWindow(window, fetchImpl, timeoutMs);
    } catch (err) {
      return { error: err ? String(err.message || err) : 'error' };
    }
  }));

  const rows = [];
  let requests = 0;
  let code = 'INFO-000';
  let message = '';
  let failures = 0;
  collected.forEach((result) => {
    if (!result || result.error) {
      failures += 1;
      return;
    }
    requests += result.requests;
    if (result.code && result.code !== 'INFO-200') code = result.code;
    if (Array.isArray(result.rows)) rows.push.apply(rows, result.rows);
  });

  const totalDays = eventDaysFromRows(rows).length;
  const items = parseScheduleRows(rows);
  const skipped = Math.max(0, rows.length - totalDays);

  if (failures === windows.length) {
    return emptyResult(meta, {
      ok: false,
      requests,
      windows: windows.length,
      message: ERROR_MESSAGE,
      emptyMessage: ERROR_MESSAGE,
      emptyHint: ERROR_HINT,
      error: '모든 요청이 실패했어요',
    });
  }

  return emptyResult(meta, {
    ok: true,
    items,
    rows,
    skipped,
    requests,
    windows: windows.length,
    partial: failures > 0,
    code: code === 'INFO-200' && items.length ? 'INFO-000' : code,
    message: failures > 0 ? '일부 날짜는 불러오지 못했어요' : (items.length ? '' : EMPTY_MONTH_MESSAGE),
    emptyHint: failures > 0 ? ERROR_HINT : '',
    fetchedAt: new Date().toISOString(),
  });
}
