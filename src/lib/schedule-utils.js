/**
 * 반복·기간 일정 전개 도우미
 * ------------------------------------------------------------
 * schedules의 반복 규칙(none/daily/weekly/monthly)과 기간(여러 날)
 * 일정을 기간 안의 실제 발생 일정으로 펼칩니다.
 *
 * 기간 일정 저장 방법
 *  - schedules 표에는 별도 컬럼(span_end_date, metadata)이 없고
 *    end_at 은 그날의 종료 시각으로 씁니다.
 *  - 그래서 기간 종료일은 memo 끝에 [[span:YYYY-MM-DD]] 표시로 함께 넣고,
 *    화면에 보여 줄 때는 표시를 지웁니다. (스키마 변경 없이 안전하게 보관)
 *
 * 학교 행사 구분 방법
 *  - 스키마를 바꾸지 않고 memo 에 [학교행사] 표시를 넣어 구분합니다.
 *  - 화면에는 표시가 보이지 않게 지우고 보여 줍니다.
 *  - 기간 표시([[span:...]])와 함께 쓰여도 순서와 상관없이 읽고 지울 수 있습니다.
 */
import { addDays, addMonths, startOfDay, pad2, dateKey } from './date-parser.js';

const SPAN_PATTERN = /\[\[span:(\d{4})-(\d{2})-(\d{2})\]\]/;
const SCHOOL_EVENT_PATTERN = /\[{1,2}\s*학교행사\s*\]{1,2}/g;

/** memo 에 넣는 학교 행사 표시 */
export const SCHOOL_EVENT_MARKER = '[학교행사]';

/** 일정의 기간 종료일(그날 00:00). 기간 일정이 아니면 null. */
export function readSpanEndDate(schedule) {
  if (!schedule) return null;
  const match = SPAN_PATTERN.exec(String(schedule.memo || ''));
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/** 메모에서 기간 표시를 지운, 사용자에게 보여 줄 메모 */
export function stripSpanMarker(memo) {
  return String(memo || '').replace(SPAN_PATTERN, ' ').replace(/[ \t]{2,}/g, ' ').trim();
}

/** 메모 끝에 기간 종료일 표시를 넣습니다. */
export function withSpanMarker(memo, spanEnd) {
  const clean = stripSpanMarker(memo);
  if (!spanEnd) return clean;
  const date = startOfDay(spanEnd);
  const endKey = date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  return (clean ? clean + ' ' : '') + '[[span:' + endKey + ']]';
}

/** 메모에서 학교 행사 표시만 지운 메모 */
export function stripSchoolEventMarker(memo) {
  return String(memo || '')
    .replace(SCHOOL_EVENT_PATTERN, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * 메모 끝에 학교 행사 표시를 넣거나 뺍니다.
 * 기간 표시([[span:...]])는 건드리지 않고 그대로 둡니다.
 */
export function withSchoolEventMarker(memo, isSchool) {
  const clean = stripSchoolEventMarker(memo);
  if (!isSchool) return clean;
  return (clean ? clean + ' ' : '') + SCHOOL_EVENT_MARKER;
}

/** 이 일정이 학교 행사인지 (memo 의 [학교행사] 표시로 판단) */
export function isSchoolEventSchedule(schedule) {
  if (!schedule) return false;
  return /\[{1,2}\s*학교행사\s*\]{1,2}/.test(String(schedule.memo || ''));
}

/** 화면에 보여 줄 메모 (기간 표시·학교 행사 표시를 모두 지움) */
export function stripAllMarkers(memo) {
  return stripSpanMarker(stripSchoolEventMarker(memo))
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * 기간 안 날짜별 학교 행사 이름 묶음
 * 같은 날 개인 일정과 겹치는지 알려 줄 때 쓰는 도우미입니다.
 */
export function groupSchoolEventsByDay(schedules, rangeStart, rangeEnd) {
  const byDay = new Map();
  const schoolOnly = (schedules || []).filter(isSchoolEventSchedule);
  expandSchedules(schoolOnly, rangeStart, rangeEnd).forEach((occ) => {
    const k = dateKey(occ.occurrenceStart);
    if (!byDay.has(k)) byDay.set(k, []);
    const names = byDay.get(k);
    if (!names.includes(occ.title)) names.push(occ.title);
  });
  return byDay;
}

/**
 * 개인 일정과 같은 날 학교 행사가 있는 날을 추려 냅니다.
 * @param {Array} personalOccurrences 펼쳐 둔 개인 일정(회차)
 * @param {Map} schoolByDay groupSchoolEventsByDay 결과
 * @returns {Array<{dateKey: string, names: string[]}>} 날짜순 목록
 */
export function findSchoolOverlaps(personalOccurrences, schoolByDay) {
  if (!schoolByDay || !schoolByDay.size) return [];
  const days = new Set((personalOccurrences || []).map((occ) => dateKey(occ.occurrenceStart)));
  const overlaps = [];
  Array.from(days).sort().forEach((k) => {
    const names = schoolByDay.get(k);
    if (names && names.length) overlaps.push({ dateKey: k, names });
  });
  return overlaps;
}

/** 시작일~기간 종료일까지 며칠인지 (1일 일정이면 1) */
export function spanDayCount(schedule) {
  const spanEnd = readSpanEndDate(schedule);
  if (!spanEnd) return 1;
  const start = startOfDay(new Date(schedule.start_at));
  if (Number.isNaN(start.getTime())) return 1;
  return Math.min(400, Math.max(1, Math.round((spanEnd.getTime() - start.getTime()) / 86400000) + 1));
}

/** 기간 일정의 각 날짜(0일차…)를 돌려 줍니다. */
export function spanDays(schedule) {
  const spanEnd = readSpanEndDate(schedule);
  const start = startOfDay(new Date(schedule.start_at));
  if (!spanEnd || Number.isNaN(start.getTime())) return [start];
  const total = spanDayCount(schedule);
  const days = [];
  for (let i = 0; i < total; i += 1) days.push(addDays(start, i));
  return days;
}

/** 반복·기간 일정을 기간 안의 실제 발생 일정으로 펼칩니다. */
export function expandSchedules(schedules, rangeStart, rangeEnd) {
  const results = [];
  (schedules || []).forEach((schedule) => {
    const baseStart = new Date(schedule.start_at);
    const baseEnd = new Date(schedule.end_at || schedule.start_at);
    if (Number.isNaN(baseStart.getTime())) return;
    const duration = Math.max(0, baseEnd.getTime() - baseStart.getTime());
    const recurrence = schedule.recurrence || 'none';
    const spanEnd = readSpanEndDate(schedule);
    const dayTotal = spanDayCount(schedule);
    const memo = stripSpanMarker(schedule.memo);

    /* 첫 회차의 시작일로부터 dayIndex일째 되는 날의 시작·종료 */
    const makeOccurrence = (base, dayIndex) => {
      const dayStart = addDays(startOfDay(base), dayIndex);
      const start = new Date(dayStart);
      start.setHours(base.getHours(), base.getMinutes(), 0, 0);
      let end;
      if (dayIndex === 0) {
        end = new Date(start.getTime() + duration);
      } else {
        end = new Date(dayStart);
        end.setHours(baseEnd.getHours(), baseEnd.getMinutes(), 0, 0);
        if (end <= start) end = new Date(start.getTime() + Math.max(duration, 30 * 60000));
      }
      return { start, end };
    };

    const push = (base, dayIndex, isRecurring) => {
      const occurrence = makeOccurrence(base, dayIndex);
      if (occurrence.end < rangeStart || occurrence.start > rangeEnd) return;
      results.push(Object.assign({}, schedule, {
        memo,
        isSchoolEvent: isSchoolEventSchedule(schedule),
        occurrenceStart: occurrence.start,
        occurrenceEnd: occurrence.end,
        occurrenceKey: schedule.id + '@' + occurrence.start.toISOString(),
        isRecurring,
        isSpan: dayTotal > 1,
        spanDay: dayIndex + 1,
        spanTotal: dayTotal,
        spanStartDate: addDays(startOfDay(base), 0),
        spanEndDate: addDays(startOfDay(base), dayTotal - 1),
      }));
    };

    if (recurrence === 'none') {
      if (baseEnd >= rangeStart || spanEnd) {
        for (let day = 0; day < dayTotal; day += 1) push(baseStart, day, false);
      }
      return;
    }

    let count = 0;
    let cursor = new Date(baseStart);
    const advance = (steps) => {
      count += steps;
      if (recurrence === 'daily') cursor = addDays(baseStart, count);
      else if (recurrence === 'weekly') cursor = addDays(baseStart, count * 7);
      else cursor = addMonths(baseStart, count);
    };

    // 기간 시작 이전은 계산으로 건너뜁니다 (오래된 반복 일정도 정확히).
    if (rangeStart > baseStart) {
      let jump = 0;
      if (recurrence === 'daily') jump = Math.floor((rangeStart - baseStart) / 86400000);
      else if (recurrence === 'weekly') jump = Math.floor((rangeStart - baseStart) / (7 * 86400000));
      else jump = Math.max(0, (rangeStart.getFullYear() - baseStart.getFullYear()) * 12 + (rangeStart.getMonth() - baseStart.getMonth()));
      advance(Math.max(0, jump - dayTotal));
    }
    while (cursor < rangeStart && count < 4000) advance(1);

    while (cursor <= rangeEnd && count < 4000) {
      for (let day = 0; day < dayTotal && count < 4000; day += 1) push(cursor, day, true);
      advance(1);
    }
  });

  return results.sort((a, b) => a.occurrenceStart - b.occurrenceStart);
}

/** 기간 일정을 사람이 읽기 쉬운 한 줄로 */
export function spanLabel(schedule) {
  const end = readSpanEndDate(schedule);
  if (!end) return '';
  const start = startOfDay(new Date(schedule.start_at));
  return dateKey(start) + ' ~ ' + dateKey(end);
}
