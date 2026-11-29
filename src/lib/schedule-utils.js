/**
 * 반복 일정 전개 도우미
 * ------------------------------------------------------------
 * schedules의 반복 규칙(none/daily/weekly/monthly)을 기간 안의
 * 실제 발생 일정으로 펼칩니다. 일정 뷰와 알림 검사에서 함께 씁니다.
 */
import { addDays, addMonths } from './date-parser.js';

/** 반복 일정을 기간 안의 실제 발생 일정으로 펼칩니다. */
export function expandSchedules(schedules, rangeStart, rangeEnd) {
  const results = [];
  (schedules || []).forEach((schedule) => {
    const baseStart = new Date(schedule.start_at);
    const baseEnd = new Date(schedule.end_at || schedule.start_at);
    if (Number.isNaN(baseStart.getTime())) return;
    const duration = Math.max(0, baseEnd.getTime() - baseStart.getTime());
    const recurrence = schedule.recurrence || 'none';

    if (recurrence === 'none') {
      if (baseEnd >= rangeStart && baseStart <= rangeEnd) {
        results.push(Object.assign({}, schedule, {
          occurrenceStart: baseStart,
          occurrenceEnd: baseEnd,
          occurrenceKey: schedule.id + '@' + baseStart.toISOString(),
          isRecurring: false,
        }));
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
      advance(Math.max(0, jump));
    }
    while (cursor < rangeStart && count < 4000) advance(1);

    while (cursor <= rangeEnd && count < 4000) {
      const end = new Date(cursor.getTime() + duration);
      results.push(Object.assign({}, schedule, {
        occurrenceStart: new Date(cursor),
        occurrenceEnd: end,
        occurrenceKey: schedule.id + '@' + cursor.toISOString(),
        isRecurring: true,
      }));
      advance(1);
    }
  });

  return results.sort((a, b) => a.occurrenceStart - b.occurrenceStart);
}

