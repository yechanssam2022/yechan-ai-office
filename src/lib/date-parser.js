/**
 * 한국어 자연어 일정 파서
 * ------------------------------------------------------------
 * "내일 오후 3시 학부모 상담", "다음주 화요일 4시 30분 수업 준비",
 * "매주 월요일 9시 주간 회의", "12/5 저녁 7시 연구소 모임 2시간"
 * 같은 문장을 날짜·시간·반복·중요도·알림으로 나눕니다.
 *
 * 브라우저에서 즉시 해석해 미리보기를 보여 주고,
 * 확인 후 DB(schedules)에 저장하는 구조입니다.
 */

const WEEKDAY_CHARS = ['일', '월', '화', '수', '목', '금', '토'];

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

export function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}

function safeDate(year, month, day) {
  const d = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return d;
}

function weekdayIndex(word) {
  return WEEKDAY_CHARS.indexOf(word);
}

/** 오늘 기준으로 가장 가까운(오늘 포함) 해당 요일 */
function upcomingWeekday(now, target) {
  const today = startOfDay(now);
  const delta = (target - today.getDay() + 7) % 7;
  return addDays(today, delta);
}

/** 이번 주(월요일 시작) 기준 offsetWeeks 주의 해당 요일 */
function weekdayInWeek(now, offsetWeeks, target) {
  const today = startOfDay(now);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const targetMonday = addDays(monday, offsetWeeks * 7);
  const indexFromMonday = (target + 6) % 7;
  return addDays(targetMonday, indexFromMonday);
}

function applyMeridiem(hour, meridiem) {
  if (hour > 23) return null;
  if (!meridiem) {
    // 오전/오후를 말하지 않으면 1~6시는 오후로, 7~11시는 오전으로 해석합니다.
    if (hour >= 1 && hour <= 6) return hour + 12;
    return hour;
  }
  if (meridiem === '오후' || meridiem === '저녁' || meridiem === '밤') {
    if (hour === 12) return 12;
    return hour < 12 ? hour + 12 : hour;
  }
  if (meridiem === '점심') {
    if (hour >= 12) return hour;
    return hour <= 2 ? hour + 12 : hour;
  }
  // 오전, 아침, 새벽
  if (hour === 12) return 0;
  return hour;
}

const MERIDIEM = '(오전|오후|아침|점심|저녁|밤|새벽)';

/**
 * "월요일부터 일요일까지", "12/1~12/7", "12월 1일부터 12월 7일까지"처럼
 * 두 날짜 사이의 기간을 찾습니다. 찾으면 { start, end, matched } 를 돌려줍니다.
 */
function parseSpanRange(text, now) {
  const today = startOfDay(now);
  const WD = '(월|화|수|목|금|토|일)';
  const SEP = '(?:부터|~|∼|에서|-|에서부터)';
  const UNTIL = '(?:까지)?';
  let m;

  // 0) 상대 날짜 ~ 상대 날짜 (예: "오늘부터 모레까지")
  const RELATIVE = { '오늘': 0, '금일': 0, '내일': 1, '명일': 1, '모레': 2, '글피': 3 };
  m = text.match(/(오늘|금일|내일|명일|모레|글피)\s*부터\s*(오늘|금일|내일|명일|모레|글피)\s*(?:까지)?/);
  if (m) {
    const startOffset = RELATIVE[m[1]];
    const endOffset = RELATIVE[m[2]];
    if (endOffset >= startOffset) {
      return { start: addDays(today, startOffset), end: addDays(today, endOffset), matched: m[0] };
    }
  }

  // 1) 요일 ~ 요일 (예: "월요일부터 일요일까지", "이번 주 금요일~일요일")
  m = text.match(new RegExp('(이번\\s*주\\s*)?' + WD + '\\s*요일\\s*' + SEP + '\\s*' + WD + '\\s*요일\\s*' + UNTIL));
  if (m) {
    const startIdx = weekdayIndex(m[2]);
    const endIdx = weekdayIndex(m[3]);
    if (startIdx >= 0 && endIdx >= 0) {
      const start = m[1] ? weekdayInWeek(now, 0, startIdx) : upcomingWeekday(now, startIdx);
      let delta = (endIdx - startIdx + 7) % 7;
      if (delta === 0) delta = 7;
      if (delta > 6) delta = 6;
      return { start, end: addDays(start, delta), matched: m[0] };
    }
  }

  // 1-2) 줄임 요일 (예: "월~금 워크숍")
  m = text.match(new RegExp('(?:^|\\s)' + WD + '\\s*[~∼]\\s*' + WD + '(?=\\s|$)'));
  if (m) {
    const startIdx = weekdayIndex(m[1]);
    const endIdx = weekdayIndex(m[2]);
    if (startIdx >= 0 && endIdx >= 0) {
      const start = upcomingWeekday(now, startIdx);
      let delta = (endIdx - startIdx + 7) % 7;
      if (delta === 0) delta = 7;
      if (delta > 6) delta = 6;
      return { start, end: addDays(start, delta), matched: m[0].trim() };
    }
  }

  // 2) 월/일 ~ 월/일 (예: "12월 1일부터 12월 7일까지")
  m = text.match(new RegExp('(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일?\\s*' + SEP + '\\s*(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일\\s*' + UNTIL));
  if (m) {
    const startMonth = Number(m[1]);
    const startDay = Number(m[2]);
    let start = safeDate(today.getFullYear(), startMonth, startDay);
    if (start && start < today) start = safeDate(today.getFullYear() + 1, startMonth, startDay);
    let end = safeDate(start ? start.getFullYear() : today.getFullYear(), Number(m[3]), Number(m[4]));
    if (start && end && end < start) end = safeDate(start.getFullYear() + 1, Number(m[3]), Number(m[4]));
    if (start && end) return { start, end, matched: m[0] };
  }

  // 3) 월/일 ~ 일 (같은 달 안에서, 예: "12월 1일부터 7일까지")
  m = text.match(new RegExp('(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일\\s*' + SEP + '\\s*(\\d{1,2})\\s*일\\s*' + UNTIL));
  if (m) {
    let start = safeDate(today.getFullYear(), Number(m[1]), Number(m[2]));
    if (start && start < today) start = safeDate(today.getFullYear() + 1, Number(m[1]), Number(m[2]));
    if (start) {
      let end = safeDate(start.getFullYear(), Number(m[1]), Number(m[3]));
      if (end && end < start) end = safeDate(start.getFullYear(), Number(m[1]) + 1, Number(m[3]));
      if (end) return { start, end, matched: m[0] };
    }
  }

  // 4) m/d ~ m/d (예: "12/1~12/7", "12.1 - 12.7")
  m = text.match(new RegExp('(\\d{1,2})\\s*[\\/.]\\s*(\\d{1,2})\\s*' + SEP + '\\s*(\\d{1,2})\\s*[\\/.]\\s*(\\d{1,2})\\s*' + UNTIL));
  if (m) {
    const startMonth = Number(m[1]);
    const startDay = Number(m[2]);
    const endMonth = Number(m[3]);
    const endDay = Number(m[4]);
    if (startMonth <= 12 && startDay <= 31 && endMonth <= 12 && endDay <= 31) {
      let start = safeDate(today.getFullYear(), startMonth, startDay);
      if (start && start < today) start = safeDate(today.getFullYear() + 1, startMonth, startDay);
      let end = safeDate(start ? start.getFullYear() : today.getFullYear(), endMonth, endDay);
      if (start && end && end < start) end = safeDate(start.getFullYear() + 1, endMonth, endDay);
      if (start && end) return { start, end, matched: m[0] };
    }
  }

  return null;
}

/**
 * @param {string} raw 사용자가 입력한 문장
 * @param {Date} now 기준 시각
 * @returns {object} 파싱 결과
 */
export function parseScheduleText(raw, now = new Date()) {
  const original = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!original) {
    return { ok: false, reason: '일정 내용을 입력해 주세요.' };
  }

  let rest = ' ' + original + ' ';
  const warnings = [];
  const matched = {};
  let recurrence = 'none';
  let recurrenceDay = null;
  let baseDate = null;
  let hour = null;
  let minute = 0;
  let endHour = null;
  let endMinute = null;
  let durationMinutes = null;
  let priority = 'medium';
  let remindMinutes = null;
  let location = '';

  // ── 장소: "장소: 3층 회의실" (장소 낱말까지만 떼어 냅니다) ──────
  let m = rest.match(/(?:장소|위치)\s*[:：]\s*(.+)$/);
  if (m) {
    const words = m[1].trim().split(/\s+/);
    const placeWords = [];
    for (let i = 0; i < words.length && placeWords.length < 3; i += 1) {
      const w = words[i];
      const looksPlace = /층|호|실|관|당|센터|학교|병원|카페|연구소|교실|강당|집|역|점|원/.test(w);
      if (i === 0 || looksPlace) placeWords.push(w);
      else break;
    }
    location = placeWords.join(' ');
    rest = rest.replace(m[0], ' ' + words.slice(placeWords.length).join(' '));
  }
  if (!location) {
    m = rest.match(/(?:장소|위치)\s*[:：]?\s*([^\s,，]{1,30})/);
    if (m) {
      location = m[1].trim();
      rest = rest.replace(m[0], ' ');
    }
  }

  // ── 알림: "30분 전", "1시간 전" ─────────────────────────────
  m = rest.match(/(\d{1,3})\s*분\s*전/);
  if (m) {
    remindMinutes = Number(m[1]);
    rest = rest.replace(m[0], ' ').replace(/(으로|로)?\s*알림(으로|은|을|이)?/g, ' ');
  } else {
    m = rest.match(/(\d{1,2})\s*시간\s*전/);
    if (m) {
      remindMinutes = Number(m[1]) * 60;
      rest = rest.replace(m[0], ' ').replace(/(으로|로)?\s*알림(으로|은|을|이)?/g, ' ');
    }
  }

  // ── 기간 일정: "월요일부터 일요일까지", "12/1~12/7" ─────────
  let spanEnd = null;
  const spanRange = parseSpanRange(rest, now);
  if (spanRange) {
    baseDate = spanRange.start;
    spanEnd = spanRange.end;
    matched.span = spanRange.matched;
    rest = rest.replace(spanRange.matched, ' ');
  }

  // ── 반복 ────────────────────────────────────────────────────
  if (/매일/.test(rest)) {
    recurrence = 'daily';
    rest = rest.replace(/매일/, ' ');
  } else if ((m = rest.match(/매주\s*(월|화|수|목|금|토|일)요일?/))) {
    recurrence = 'weekly';
    recurrenceDay = weekdayIndex(m[1]);
    baseDate = upcomingWeekday(now, recurrenceDay);
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/매월\s*(\d{1,2})\s*일/))) {
    recurrence = 'monthly';
    recurrenceDay = Number(m[1]);
    const today = startOfDay(now);
    let candidate = safeDate(today.getFullYear(), today.getMonth() + 1, recurrenceDay);
    if (candidate && candidate < today) {
      candidate = safeDate(today.getFullYear(), today.getMonth() + 2, recurrenceDay);
    }
    if (candidate) baseDate = candidate;
    rest = rest.replace(m[0], ' ');
  }

  // ── 상대 날짜 ───────────────────────────────────────────────
  if ((m = rest.match(/글피/))) {
    baseDate = addDays(startOfDay(now), 3);
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/모레/))) {
    baseDate = addDays(startOfDay(now), 2);
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/내일|명일/))) {
    baseDate = addDays(startOfDay(now), 1);
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/오늘|금일/))) {
    baseDate = startOfDay(now);
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(이번|다음|담|다다음)\s*주\s*(월|화|수|목|금|토|일)요일?/))) {
    const offset = m[1] === '다다음' ? 2 : (m[1] === '이번' ? 0 : 1);
    baseDate = weekdayInWeek(now, offset, weekdayIndex(m[2]));
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(월|화|수|목|금|토|일)요일/))) {
    baseDate = upcomingWeekday(now, weekdayIndex(m[1]));
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  }

  // ── 절대 날짜 ───────────────────────────────────────────────
  if ((m = rest.match(/(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?/))) {
    baseDate = safeDate(Number(m[1]), Number(m[2]), Number(m[3])) || baseDate;
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/))) {
    const today = startOfDay(now);
    let candidate = safeDate(today.getFullYear(), Number(m[1]), Number(m[2]));
    if (candidate && candidate < today) {
      candidate = safeDate(today.getFullYear() + 1, Number(m[1]), Number(m[2]));
    }
    baseDate = candidate || baseDate;
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(?:^|\s)(\d{1,2})\s*[\/.]\s*(\d{1,2})(?=\s|$)/))) {
    const today = startOfDay(now);
    let candidate = safeDate(today.getFullYear(), Number(m[1]), Number(m[2]));
    if (candidate && candidate < today) {
      candidate = safeDate(today.getFullYear() + 1, Number(m[1]), Number(m[2]));
    }
    baseDate = candidate || baseDate;
    matched.date = m[1] + '/' + m[2];
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(\d{1,2})\s*일(?=\s|$)/)) && !/시간/.test(m[0])) {
    const today = startOfDay(now);
    let candidate = safeDate(today.getFullYear(), today.getMonth() + 1, Number(m[1]));
    if (candidate && candidate < today) {
      candidate = safeDate(today.getFullYear(), today.getMonth() + 2, Number(m[1]));
    }
    baseDate = candidate || baseDate;
    matched.date = m[0];
    rest = rest.replace(m[0], ' ');
  }

  // ── 시간 (범위) ─────────────────────────────────────────────
  const rangeMatch = rest.match(new RegExp(
    MERIDIEM + '?\\s*(\\d{1,2})\\s*(?:시|:)\\s*(?:(\\d{1,2})\\s*분|반)?\\s*(?:부터|~|-|에서)\\s*' +
    MERIDIEM + '?\\s*(\\d{1,2})\\s*(?:시|:)\\s*(?:(\\d{1,2})\\s*분|반)?\\s*(?:까지)?'
  ));

  if (rangeMatch) {
    const startMeridiem = rangeMatch[1] || rangeMatch[4];
    const startH = applyMeridiem(Number(rangeMatch[2]), startMeridiem);
    const parts = rangeMatch[0].split(/부터|~|-|에서/);
    const firstPart = parts[0] || '';
    const secondPart = parts.slice(1).join('') || '';
    const startM = rangeMatch[3] ? Number(rangeMatch[3]) : (/반/.test(firstPart) ? 30 : 0);
    let endH = applyMeridiem(Number(rangeMatch[5]), rangeMatch[4] || startMeridiem);
    const endM = rangeMatch[6] ? Number(rangeMatch[6]) : (/반/.test(secondPart) ? 30 : 0);
    if (startH !== null && endH !== null) {
      hour = startH;
      minute = startM;
      if (endH < startH || (endH === startH && endM <= startM)) endH += 12;
      endHour = endH;
      endMinute = endM;
      matched.time = rangeMatch[0].trim();
      rest = rest.replace(rangeMatch[0], ' ');
    }
  }

  if (hour === null) {
    const colon = rest.match(new RegExp(MERIDIEM + '?\\s*(\\d{1,2})\\s*:\\s*(\\d{2})'));
    if (colon) {
      const h = applyMeridiem(Number(colon[2]), colon[1]);
      if (h !== null) {
        hour = h;
        minute = Number(colon[3]);
        matched.time = colon[0].trim();
        rest = rest.replace(colon[0], ' ');
      }
    }
  }

  if (hour === null) {
    const si = rest.match(new RegExp(MERIDIEM + '?\\s*(\\d{1,2})\\s*시\\s*(?:(\\d{1,2})\\s*분|반)?(?!\\s*간)'));
    if (si) {
      const h = applyMeridiem(Number(si[2]), si[1]);
      if (h !== null) {
        hour = h;
        minute = si[3] ? Number(si[3]) : (si[0].trim().endsWith('반') ? 30 : 0);
        matched.time = si[0].trim();
        rest = rest.replace(si[0], ' ');
      }
    }
  }

  // ── 소요 시간: "2시간", "1시간 30분" ────────────────────────
  if (hour !== null && endHour === null) {
    m = rest.match(/(\d+(?:\.\d+)?)\s*시간(?:\s*(\d{1,2})\s*분)?/);
    if (m) {
      durationMinutes = Math.round(Number(m[1]) * 60) + (m[2] ? Number(m[2]) : 0);
      rest = rest.replace(m[0], ' ');
    }
  }

  // ── 중요도 ──────────────────────────────────────────────────
  if (/중요|긴급|급한|꼭\s*해야|반드시/.test(rest)) {
    priority = 'high';
    rest = rest.replace(/중요|긴급|급한|꼭\s*해야|반드시/g, ' ');
  } else if (/낮음|여유|천천히/.test(rest)) {
    priority = 'low';
    rest = rest.replace(/낮음|여유|천천히/g, ' ');
  }

  // ── 날짜/시간 기본값 ────────────────────────────────────────
  if (!baseDate) {
    baseDate = startOfDay(now);
    warnings.push('날짜를 찾지 못해 오늘로 설정했어요.');
  }
  if (hour === null) {
    hour = 9;
    minute = 0;
    warnings.push('시간을 찾지 못해 오전 9시로 설정했어요.');
  }

  const start = new Date(baseDate);
  start.setHours(hour, minute, 0, 0);

  let end;
  if (endHour !== null) {
    end = new Date(baseDate);
    end.setHours(endHour, endMinute || 0, 0, 0);
    if (end <= start) end = new Date(start.getTime() + 60 * 60 * 1000);
  } else if (durationMinutes) {
    end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  } else {
    end = new Date(start.getTime() + 60 * 60 * 1000);
  }

  if (start.getTime() < now.getTime() - 60 * 1000) {
    warnings.push('지난 시각이에요. 필요하면 날짜를 바꿔 주세요.');
  }

  // ── 제목 정리 ───────────────────────────────────────────────
  let title = rest
    .replace(/[,，、]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  title = title.replace(/^[-–—:·!！?？~,，、\s]+|[-–—:·!！?？~,，、\s]+$/g, '').trim();
  title = title.replace(/(에서|에게|으로|로)$/, '').trim();
  title = title.replace(/^(에|에서|부터|까지|은|는|이|가|을|를|와|과)\s+/, '').trim();
  if (!title) {
    title = '새 일정';
    warnings.push('제목을 찾지 못했어요. 내용을 확인해 주세요.');
  }

  return {
    ok: true,
    title,
    start,
    end,
    startISO: start.toISOString(),
    endISO: end.toISOString(),
    allDay: !matched.time,
    spanEnd,
    spanDays: spanEnd ? Math.round((startOfDay(spanEnd) - baseDate) / 86400000) + 1 : 1,
    recurrence,
    recurrenceDay,
    priority,
    remindMinutes: remindMinutes === null ? null : remindMinutes,
    location,
    matched,
    warnings,
    source: original,
  };
}

// ── 표시용 포맷 도우미 ────────────────────────────────────────

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function dateKey(date) {
  const d = new Date(date);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function formatTimeHM(date) {
  const d = new Date(date);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

export function formatKoreanDate(date, options = {}) {
  const d = new Date(date);
  const base = (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  return options.weekday ? base + ' (' + WEEKDAY_CHARS[d.getDay()] + ')' : base;
}

export function formatDateTimeKo(value, options = {}) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const year = options.year === false ? '' : d.getFullYear() + '년 ';
  return year + formatKoreanDate(d, { weekday: options.weekday !== false }) + ' ' + formatTimeHM(d);
}

export function relativeDayLabel(date, now = new Date()) {
  const target = startOfDay(date).getTime();
  const today = startOfDay(now).getTime();
  const diff = Math.round((target - today) / 86400000);
  if (diff === 0) return '오늘';
  if (diff === 1) return '내일';
  if (diff === 2) return '모레';
  if (diff === -1) return '어제';
  if (diff > 2 && diff < 7) return '이번 주 ' + WEEKDAY_CHARS[new Date(date).getDay()] + '요일';
  return formatKoreanDate(date, { weekday: true });
}

export function weekdayName(date) {
  return WEEKDAY_CHARS[new Date(date).getDay()] + '요일';
}
