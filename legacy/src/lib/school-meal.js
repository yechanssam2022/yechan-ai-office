/**
 * 충남 당진 송산초등학교 오늘의 급식 (나이스 교육정보 개방 포털)
 * ------------------------------------------------------------
 *  - 공개 API(키 없음)를 브라우저에서 바로 호출합니다.
 *      https://open.neis.go.kr/hub/mealServiceDietInfo
 *      · Access-Control-Allow-Origin: * 확인됨 → CORS 문제 없음
 *  - 오늘 날짜는 Asia/Seoul 기준으로 계산합니다.
 *      (한국은 서머타임이 없어 UTC+9 고정 오프셋으로 정확합니다.)
 *  - DDISH_NM 의 <br/> 줄바꿈, 알레르기 번호 "(1.2.5)", 끝의 특수기호(*, -)를
 *    정리해 메뉴 이름 배열로 만듭니다.
 *  - 주말·공휴일·방학(INFO-200)이나 네트워크 오류에도 앱이 깨지지 않도록
 *    항상 같은 모양의 결과(ok / hasMeal / items / emptyMessage)를 돌려줍니다.
 */

export const SCHOOL = {
  officeCode: 'N10',       // 충청남도교육청
  schoolCode: '8291034',   // 송산초등학교
  name: '충남 당진 송산초',
  fullName: '충남 당진 송산초등학교',
  mealType: '중식',
};

export const MEAL_API_URL = 'https://open.neis.go.kr/hub/mealServiceDietInfo';

export const EMPTY_DAY_MESSAGE = '오늘은 급식이 없는 날이에요';
export const EMPTY_DAY_HINT = '주말·공휴일·방학에는 급식이 없어요';
export const LOADING_MESSAGE = '급식 메뉴를 불러오는 중이에요…';
export const ERROR_MESSAGE = '급식 정보를 불러오지 못했어요';
export const ERROR_HINT = '잠시 뒤 다시 확인해 주세요';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * Asia/Seoul 기준 연·월·일·요일 (한국은 UTC+9 고정).
 * @returns {{ year:number, month:number, day:number, weekday:number }}
 */
export function seoulDate(date) {
  let base;
  if (date instanceof Date) base = date;
  else if (date === undefined || date === null || date === '') base = new Date();
  else base = new Date(date);
  if (!(base instanceof Date) || Number.isNaN(base.getTime())) base = new Date();
  const shifted = new Date(base.getTime() + KST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

/** Asia/Seoul 기준 YYYYMMDD (나이스 MLSV_YMD 형식) */
export function dateKeyOf(date) {
  if (typeof date === 'string' && /^\d{8}$/.test(date.trim())) return date.trim();
  const parts = seoulDate(date);
  return String(parts.year) + pad2(parts.month) + pad2(parts.day);
}

/** 'YYYYMMDD' → '11월 30일 (월)' (값이 이상하면 오늘 날짜) */
export function formatMealDate(key) {
  const text = String(key || '').replace(/[^0-9]/g, '');
  let year;
  let month;
  let day;
  if (text.length === 8) {
    year = Number(text.slice(0, 4));
    month = Number(text.slice(4, 6));
    day = Number(text.slice(6, 8));
  } else {
    const today = seoulDate();
    year = today.year;
    month = today.month;
    day = today.day;
  }
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (Number.isNaN(weekday) || !WEEKDAYS[weekday]) return month + '월 ' + day + '일';
  return month + '월 ' + day + '일 (' + WEEKDAYS[weekday] + ')';
}

/** 메뉴 한 줄에서 알레르기 번호·특수기호를 걷어 냅니다. */
export function cleanDishName(raw) {
  let name = String(raw === null || raw === undefined ? '' : raw);
  name = name.replace(/<br\s*\/?>/gi, ' ');
  // 알레르기 번호: (1.2.5.13) · ( 1. 2 ) · (1)
  name = name.replace(/\(\s*[0-9][0-9.\s]*\)/g, ' ');
  // 출처 표시·특수기호: *, -, ~, ^, ※, ★ … (끝/앞)
  name = name.replace(/[*※★☆~^+\-–—]+\s*$/g, ' ');
  name = name.replace(/^\s*[*※★☆~^+\-–—]+/g, ' ');
  name = name.replace(/\s+/g, ' ').trim();
  return name;
}

/** DDISH_NM 문자열 하나를 메뉴 이름 배열로 */
export function parseDishes(ddish) {
  const text = String(ddish === null || ddish === undefined ? '' : ddish);
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .split('\n')
    .map(cleanDishName)
    .filter(Boolean);
}

/**
 * 나이스 응답(JSON)에서 결과 코드와 식단 행을 꺼냅니다.
 *  - INFO-000: 정상 · INFO-200: 해당하는 데이터 없음 · ERROR-*: 오류
 * @returns {{ code:string, message:string, rows:Array }}
 */
export function readMealPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { code: 'EMPTY', message: '응답이 비어 있어요', rows: [] };
  }
  if (payload.RESULT && !payload.mealServiceDietInfo) {
    return {
      code: String(payload.RESULT.CODE || 'ERROR'),
      message: String(payload.RESULT.MESSAGE || ''),
      rows: [],
    };
  }
  const service = payload.mealServiceDietInfo;
  if (!Array.isArray(service)) {
    return { code: 'EMPTY', message: '급식 정보가 없어요', rows: [] };
  }
  let code = 'INFO-000';
  let message = '';
  const rows = [];
  service.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    if (Array.isArray(block.row)) rows.push.apply(rows, block.row);
    if (Array.isArray(block.head)) {
      block.head.forEach((item) => {
        if (item && item.RESULT && item.RESULT.CODE) {
          code = String(item.RESULT.CODE);
          message = String(item.RESULT.MESSAGE || '');
        }
      });
    }
  });
  return { code, message, rows };
}

/** 같은 날짜의 여러 급식(조식·중식·석식) 중 중식 행만 고릅니다. */
export function pickMealRow(rows, mealType) {
  const wanted = String(mealType || SCHOOL.mealType).trim();
  const list = Array.isArray(rows) ? rows : [];
  return list.find((row) => row && String(row.MMEAL_SC_NM || '').trim() === wanted) || null;
}

function baseResult(meta) {
  return {
    ok: true,
    hasMeal: false,
    schoolName: SCHOOL.fullName,
    mealType: SCHOOL.mealType,
    date: meta.date,
    dateLabel: meta.dateLabel,
    items: [],
    calories: '',
    serves: '',
    emptyMessage: '',
    emptyHint: '',
    message: '',
    fetchedAt: new Date().toISOString(),
    source: 'NEIS',
  };
}

/** 나이스 응답 → 화면·3D 보드가 함께 쓰는 결과 모양 */
export function mealFromPayload(payload, meta) {
  const base = baseResult(meta || {});
  const parsed = readMealPayload(payload);

  if (parsed.code === 'INFO-200') {
    return Object.assign(base, { emptyMessage: EMPTY_DAY_MESSAGE, emptyHint: EMPTY_DAY_HINT, code: parsed.code });
  }
  if (parsed.code !== 'INFO-000') {
    return Object.assign(base, {
      ok: false,
      hasMeal: false,
      emptyMessage: ERROR_MESSAGE,
      emptyHint: parsed.message || ERROR_HINT,
      code: parsed.code,
      message: parsed.message,
    });
  }

  const row = pickMealRow(parsed.rows, base.mealType);
  if (!row) {
    return Object.assign(base, { emptyMessage: EMPTY_DAY_MESSAGE, emptyHint: EMPTY_DAY_HINT, code: parsed.code });
  }

  const items = parseDishes(row.DDISH_NM);
  const calories = String(row.CAL_INFO || '').replace(/\s+/g, ' ').trim();
  if (!items.length) {
    return Object.assign(base, { emptyMessage: EMPTY_DAY_MESSAGE, emptyHint: EMPTY_DAY_HINT, code: parsed.code });
  }

  return Object.assign(base, {
    ok: true,
    hasMeal: true,
    schoolName: String(row.SCHUL_NM || SCHOOL.fullName).trim() || SCHOOL.fullName,
    mealType: String(row.MMEAL_SC_NM || SCHOOL.mealType).trim() || SCHOOL.mealType,
    date: String(row.MLSV_YMD || base.date),
    items,
    calories,
    serves: row.MLSV_FGR === null || row.MLSV_FGR === undefined ? '' : String(row.MLSV_FGR),
    code: parsed.code,
  });
}

/** 오늘(또는 지정한 날)의 중식 조회 URL */
export function mealUrl(date) {
  const key = typeof date === 'string' && /^\d{8}$/.test(date) ? date : dateKeyOf(date);
  return MEAL_API_URL +
    '?Type=json' +
    '&ATPT_OFCDC_SC_CODE=' + encodeURIComponent(SCHOOL.officeCode) +
    '&SD_SCHUL_CODE=' + encodeURIComponent(SCHOOL.schoolCode) +
    '&MLSV_YMD=' + key;
}

/** 실패해도 예외를 던지지 않는 안내용 결과 */
export function mealFallback(meta, error) {
  const base = baseResult(meta || { date: dateKeyOf(), dateLabel: formatMealDate(dateKeyOf()) });
  return Object.assign(base, {
    ok: false,
    hasMeal: false,
    emptyMessage: ERROR_MESSAGE,
    emptyHint: ERROR_HINT,
    error: error ? String(error.message || error) : '',
  });
}

/**
 * 오늘의 급식 조회.
 * @param {Object} [options]
 * @param {Date|string} [options.date] 기준 날짜 (기본: 지금)
 * @param {Function} [options.fetchImpl] 테스트용 fetch 대체
 * @param {number} [options.timeoutMs] 응답 대기 시간 (기본 8초)
 * @returns {Promise<Object>} 항상 같은 모양의 결과 (절대 throw 하지 않음)
 */
export async function fetchSchoolMeal(options) {
  const opts = options || {};
  const date = opts.date;
  const key = dateKeyOf(date);
  const meta = { date: key, dateLabel: formatMealDate(key) };
  const fetchImpl = opts.fetchImpl ||
    (typeof fetch === 'function' ? fetch : null);
  if (!fetchImpl) return mealFallback(meta, new Error('fetch를 쓸 수 없어요'));

  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 8000;
  let timer = null;
  let controller = null;
  try {
    if (typeof AbortController === 'function') {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    const init = { cache: 'no-store' };
    // 주의: 이 서버는 Accept: application/json 헤더를 받으면 500 을 돌려줍니다.
    //       (브라우저 기본값인 Accept: */* 로 두면 정상 응답)
    if (controller) init.signal = controller.signal;
    const response = await fetchImpl(mealUrl(key), init);
    if (!response || response.ok === false) {
      throw new Error('HTTP ' + (response && response.status ? response.status : 'error'));
    }
    const payload = typeof response.json === 'function' ? await response.json() : response;
    return mealFromPayload(payload, meta);
  } catch (err) {
    return mealFallback(meta, err);
  } finally {
    if (timer) clearTimeout(timer);
    controller = null;
  }
}

export const fetchTodayMeal = fetchSchoolMeal;
