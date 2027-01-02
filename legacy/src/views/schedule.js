/**
 * 일정관리 비서 전용 뷰
 *  - 오늘 / 이번 주 / 이번 달 필터, 미니 달력
 *  - 일정 추가·수정·삭제·완료·반복·알림 설정
 *  - 기간(여러 날) 일정: 기간 종료일을 정하면 그 사이 모든 날짜에 표시
 *  - 한국어 자연어 빠른 입력 (브라우저에서 즉시 해석 후 저장)
 *
 * 두 비서의 캘린더 분리 (스키마 변경 없이 memo 의 [학교행사] 표시로 구분)
 *  - 일정관리 비서(role: 'schedule'): 개인 일정만 보여 주고,
 *    같은 날 학교 행사가 있으면 ⚠️ 겹침 안내를 띄웁니다.
 *  - 학교행사 비서(role: 'school_event'): 학교 행사만 보여 주고,
 *    새로 추가하는 일정은 자동으로 [학교행사] 로 저장합니다.
 */
import { PRIORITIES, RECURRENCES } from '../config.js';
import { uuid } from '../lib/store.js';
import {
  parseScheduleText, startOfDay, addDays, addMonths, dateKey,
  formatTimeHM, formatKoreanDate, relativeDayLabel, weekdayName, pad2,
} from '../lib/date-parser.js';
import { escapeHtml, openModal, confirmModal, emptyState, toast } from '../lib/ui.js';
import {
  expandSchedules, readSpanEndDate, withSpanMarker,
  isSchoolEventSchedule, withSchoolEventMarker, stripAllMarkers,
  groupSchoolEventsByDay, findSchoolOverlaps,
} from '../lib/schedule-utils.js';
import {
  fetchSchoolSchedule, findNewEvents, toScheduleRow, monthLabel,
} from '../lib/school-schedule.js';

const REMIND_OPTIONS = [
  { value: '', label: '알림 없음' },
  { value: '5', label: '5분 전' },
  { value: '10', label: '10분 전' },
  { value: '30', label: '30분 전' },
  { value: '60', label: '1시간 전' },
  { value: '1440', label: '하루 전' },
];

function reminderLabel(minutes) {
  if (minutes === null || minutes === undefined || minutes === '') return '';
  const m = Number(minutes);
  if (m === 1440) return '하루 전';
  if (m >= 60 && m % 60 === 0) return (m / 60) + '시간 전';
  return m + '분 전';
}

function isSameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

function toLocalDate(dateStr, timeStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const [hh, mm] = String(timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

function inputDateValue(date) {
  const d = new Date(date);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

/** 지금 보고 있는 비서 (역할에 따라 일정 캘린더를 나눕니다) */
function currentAssistantOf(app) {
  if (!app || !app.state) return null;
  return (app.state.assistants || []).find((a) => String(a.id) === String(app.selectedId)) || null;
}

function roleOfAssistant(assistant) {
  return assistant ? assistant.role : null;
}

export function openScheduleModal(app, options = {}) {
  const schedule = options.schedule || null;
  const defaults = options.defaults || null;
  const baseStart = schedule ? new Date(schedule.start_at) : (defaults && defaults.start) || new Date();
  const baseEnd = schedule ? new Date(schedule.end_at) : (defaults && defaults.end) || new Date(baseStart.getTime() + 3600000);
  const baseSpanEnd = schedule ? readSpanEndDate(schedule) : (defaults && defaults.spanEnd) || null;
  const baseMemo = stripAllMarkers(schedule ? schedule.memo || '' : '');
  // 학교행사 비서에서 열었으면 새 일정도 학교 행사로 저장합니다.
  // (이미 저장된 일정은 그 일정의 표시를 그대로 따릅니다.)
  const schoolRole = roleOfAssistant(currentAssistantOf(app)) === 'school_event';
  const isSchool = schedule
    ? isSchoolEventSchedule(schedule)
    : (options.schoolEvent === undefined ? schoolRole : Boolean(options.schoolEvent));

  const modal = openModal({
    title: schedule ? (isSchool ? '학교 행사 수정' : '일정 수정') : (isSchool ? '새 학교 행사' : '새 일정'),
    subtitle: schedule && schedule.recurrence && schedule.recurrence !== 'none'
      ? '반복 일정은 이 시리즈 전체에 적용돼요.'
      : '종료일을 채우면 여러 날에 걸친 기간 일정으로 저장돼요.' +
        (isSchool ? ' 🏫 학교행사 캘린더에 저장돼요.' : ''),
    wide: true,
    content:
      '<form class="form" id="schedule-form">' +
        '<label class="field"><span>일정 제목</span><input name="title" required maxlength="120" value="' +
          escapeHtml(schedule ? schedule.title : (defaults && defaults.title) || '') + '" placeholder="' + (isSchool ? '예: 학예회 · 현장체험학습' : '예: 학부모 상담') + '"></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>시작일</span><input type="date" name="date" required value="' + inputDateValue(baseStart) + '"></label>' +
          '<label class="field"><span>기간 종료일 <small class="field-optional">(여러 날)</small></span><input type="date" name="span_end" value="' +
            (baseSpanEnd ? inputDateValue(baseSpanEnd) : '') + '"></label>' +
        '</div>' +
        '<div class="field-row">' +
          '<label class="field"><span>시작 시각</span><input type="time" name="start_time" required value="' + formatTimeHM(baseStart) + '"></label>' +
          '<label class="field"><span>종료 시각</span><input type="time" name="end_time" value="' + formatTimeHM(baseEnd) + '"></label>' +
          '<label class="field"><span>중요도</span><select name="priority">' +
            Object.keys(PRIORITIES).map((p) => '<option value="' + p + '"' + (p === (schedule ? schedule.priority : (defaults && defaults.priority) || 'medium') ? ' selected' : '') + '>' + PRIORITIES[p].label + '</option>').join('') +
          '</select></label>' +
        '</div>' +
        '<div class="field-row">' +
          '<label class="field"><span>반복</span><select name="recurrence">' +
            Object.keys(RECURRENCES).map((r) => '<option value="' + r + '"' + (r === (schedule ? schedule.recurrence : 'none') ? ' selected' : '') + '>' + RECURRENCES[r] + '</option>').join('') +
          '</select></label>' +
          '<label class="field"><span>알림</span><select name="remind">' +
            REMIND_OPTIONS.map((opt) => {
              const current = schedule ? schedule.remind_minutes_before : (defaults && defaults.remind);
              const value = current === null || current === undefined ? '' : String(current);
              const exists = REMIND_OPTIONS.some((o) => o.value === value);
              const isSelected = exists ? opt.value === value : opt.value === '';
              return '<option value="' + opt.value + '"' + (isSelected ? ' selected' : '') + '>' + opt.label + '</option>';
            }).join('') +
          '</select></label>' +
        '</div>' +
        '<label class="field"><span>장소</span><input name="location" maxlength="80" value="' + escapeHtml(schedule ? schedule.location || '' : (defaults && defaults.location) || '') + '" placeholder="예: 3층 상담실"></label>' +
        '<label class="field"><span>메모</span><textarea name="memo" rows="2" placeholder="필요한 준비물이나 참고 사항">' + escapeHtml(baseMemo) + '</textarea></label>' +
        (schedule ? '<label class="check-line"><input type="checkbox" name="is_completed"' + (schedule.is_completed ? ' checked' : '') + '> 완료한 일정이에요</label>' : '') +
      '</form>',
    footer:
      (schedule ? '<button type="button" class="btn danger ghost" id="delete-schedule">삭제</button>' : '<span></span>') +
      '<div class="foot-right"><button type="button" class="btn ghost" data-close>취소</button>' +
      '<button type="button" class="btn primary" id="save-schedule">저장</button></div>',
  });

  modal.footer.querySelector('[data-close]').addEventListener('click', modal.close);

  // Enter/Return으로 폼이 제출되면 페이지가 새로고침되며 저장이 사라집니다.
  modal.body.querySelector('#schedule-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const saveBtn = modal.footer.querySelector('#save-schedule');
    if (saveBtn) saveBtn.click();
  });

  if (schedule) {
    modal.footer.querySelector('#delete-schedule').addEventListener('click', async () => {
      const yes = await confirmModal({
        title: '일정 삭제',
        message: '"' + schedule.title + '" 일정을 삭제할까요?' + (schedule.recurrence !== 'none' ? ' 반복 일정은 시리즈 전체가 삭제돼요.' : ''),
        confirmText: '삭제',
        danger: true,
      });
      if (!yes) return;
      try {
        await app.store.remove('schedules', schedule.id);
        modal.close();
        app.toast('일정을 삭제했어요.', 'success');
      } catch (err) {
        toast('삭제하지 못했어요: ' + err.message, 'error');
      }
    });
  }

  modal.footer.querySelector('#save-schedule').addEventListener('click', async () => {
    const form = modal.body.querySelector('#schedule-form');
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) {
      toast('일정 제목을 적어 주세요.');
      return;
    }
    const start = toLocalDate(data.get('date'), data.get('start_time'));
    let end = toLocalDate(data.get('date'), data.get('end_time') || data.get('start_time'));
    if (data.get('end_time') && end <= start) end = new Date(end.getTime() + 86400000);
    if (end <= start) end = new Date(start.getTime() + 3600000);

    // 기간 종료일(여러 날) — 시작일보다 뒤일 때만 기간 일정으로 저장
    const startDateRaw = String(data.get('date') || '');
    const spanRaw = String(data.get('span_end') || '');
    let spanEndDate = null;
    if (spanRaw && spanRaw !== startDateRaw) {
      const [spanY, spanM, spanD] = spanRaw.split('-').map(Number);
      const candidate = new Date(spanY, (spanM || 1) - 1, spanD || 1, 0, 0, 0, 0);
      const startDay = startOfDay(start);
      if (!Number.isNaN(candidate.getTime()) && candidate > startDay) {
        if (candidate.getTime() - startDay.getTime() <= 366 * 86400000) spanEndDate = candidate;
        else toast('기간은 1년 안으로 정해 주세요.');
      }
    }

    const remindRaw = String(data.get('remind') || '');
    const startChanged = schedule ? new Date(schedule.start_at).getTime() !== start.getTime() : false;
    const row = {
      id: schedule ? schedule.id : uuid(),
      title,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      location: String(data.get('location') || '').trim(),
      priority: data.get('priority'),
      memo: withSchoolEventMarker(withSpanMarker(String(data.get('memo') || '').trim(), spanEndDate), isSchool),
      recurrence: data.get('recurrence'),
      remind_minutes_before: remindRaw ? Number(remindRaw) : null,
      is_completed: schedule ? Boolean(data.get('is_completed')) : false,
      notified_at: schedule ? (startChanged ? null : schedule.notified_at || null) : null,
      created_at: schedule ? schedule.created_at : new Date().toISOString(),
    };
    try {
      await app.store.save('schedules', row);
      modal.close();
      app.toast(schedule
        ? '일정을 수정했어요.'
        : (isSchool ? '학교 행사를 저장했어요.' : (spanEndDate ? '기간 일정을 저장했어요.' : '일정을 저장했어요.')), 'success');
    } catch (err) {
      toast('저장하지 못했어요: ' + err.message, 'error');
    }
  });
}

export function createScheduleView(app) {
  let container = null;
  let filter = 'today';
  let cursor = new Date();
  let selectedDay = null;
  let preview = null;
  let neisBusy = false;

  function schedules() {
    return app.state.schedules || [];
  }

  function role() {
    return roleOfAssistant(currentAssistantOf(app));
  }

  /** 학교행사 비서: 학교 행사만 */
  function isSchoolCalendar() {
    return role() === 'school_event';
  }

  /** 일정관리 비서: 쌤작업실 개인 일정만 */
  function isPersonalCalendar() {
    return role() === 'schedule';
  }

  /** 이 캘린더에 보여 줄 일정만 (다른 역할이면 전부) */
  function visibleSchedules() {
    const all = schedules();
    if (isSchoolCalendar()) return all.filter((s) => isSchoolEventSchedule(s));
    if (isPersonalCalendar()) return all.filter((s) => !isSchoolEventSchedule(s));
    return all;
  }

  /** 기간 안 날짜별 학교 행사 이름 (개인 일정과 겹칠 때 경고하기 위해) */
  function schoolEventsByDay(range) {
    return groupSchoolEventsByDay(schedules(), range.start, range.end);
  }

  function rangeForFilter() {
    if (selectedDay) {
      const start = toLocalDate(selectedDay, '00:00');
      return { start, end: new Date(start.getTime() + 86400000 - 1) };
    }
    const now = new Date();
    if (filter === 'today') {
      const start = startOfDay(now);
      return { start, end: new Date(start.getTime() + 86400000 - 1) };
    }
    if (filter === 'week') {
      const monday = addDays(startOfDay(now), -((now.getDay() + 6) % 7));
      return { start: monday, end: new Date(addDays(monday, 7).getTime() - 1) };
    }
    if (filter === 'month') {
      const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      return { start, end: new Date(end.getTime() - 1) };
    }
    const start = addDays(startOfDay(now), -7);
    return { start, end: addDays(startOfDay(now), 60) };
  }

  function renderCalendar(occurrences) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // 월요일 시작
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);

    const counts = new Map();
    occurrences.forEach((occ) => {
      const k = dateKey(occ.occurrenceStart);
      counts.set(k, (counts.get(k) || 0) + 1);
    });

    const today = new Date();
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) {
      const week = cells.slice(i, i + 7).map((day) => {
        if (!day) return '<span class="cal-day empty"></span>';
        const k = dateKey(day);
        const count = counts.get(k) || 0;
        const classes = ['cal-day'];
        if (isSameDay(day, today)) classes.push('today');
        if (selectedDay === k) classes.push('selected');
        if (day.getMonth() !== month) classes.push('muted');
        return '<button type="button" class="' + classes.join(' ') + '" data-day="' + k + '">' +
            '<span class="cal-num">' + day.getDate() + '</span>' +
            (count ? '<span class="cal-dots">' + '<i></i>'.repeat(Math.min(count, 3)) + '</span>' : '') +
          '</button>';
      }).join('');
      rows.push('<div class="cal-week">' + week + '</div>');
    }

    return '<div class="mini-calendar">' +
        '<div class="cal-head">' +
          '<button type="button" class="icon-btn small" data-cal="prev" aria-label="이전 달">‹</button>' +
          '<strong>' + year + '년 ' + (month + 1) + '월</strong>' +
          '<button type="button" class="icon-btn small" data-cal="next" aria-label="다음 달">›</button>' +
        '</div>' +
        '<div class="cal-weekdays">' + ['월', '화', '수', '목', '금', '토', '일'].map((d) => '<span>' + d + '</span>').join('') + '</div>' +
        rows.join('') +
        '<button type="button" class="cal-today" data-cal="today">오늘로</button>' +
      '</div>';
  }

  function scheduleItem(occ, schoolByDay) {
    const start = occ.occurrenceStart;
    const end = occ.occurrenceEnd;
    const priority = PRIORITIES[occ.priority] || PRIORITIES.medium;
    const completed = occ.is_completed;
    const overlapNames = schoolByDay ? (schoolByDay.get(dateKey(start)) || []) : [];
    return '<li class="schedule-item' + (completed ? ' completed' : '') + (overlapNames.length ? ' has-school-overlap' : '') + '" data-occurrence="' + escapeHtml(occ.occurrenceKey) + '" data-schedule="' + escapeHtml(occ.id) + '">' +
        '<button type="button" class="check-btn" data-toggle="' + escapeHtml(occ.id) + '" aria-label="완료 표시">' + (completed ? '✓' : '') + '</button>' +
        '<div class="schedule-main">' +
          '<div class="schedule-title-row">' +
            '<span class="schedule-time">' + formatTimeHM(start) + '</span>' +
            '<strong class="schedule-title">' + escapeHtml(occ.title) + '</strong>' +
            (occ.priority !== 'medium' ? '<span class="badge" style="color:' + priority.color + ';background:' + priority.bg + '">' + priority.label + '</span>' : '') +
            (occ.recurrence !== 'none' ? '<span class="badge badge-muted">' + RECURRENCES[occ.recurrence] + '</span>' : '') +
            (occ.isSpan ? '<span class="badge badge-muted">기간 ' + occ.spanTotal + '일</span>' : '') +
            (overlapNames.length ? '<span class="badge school-overlap-badge">⚠️ 같은 날 학교 행사가 있어요: ' + escapeHtml(overlapNames.join(', ')) + '</span>' : '') +
          '</div>' +
          '<div class="schedule-sub">' +
            '<span>' + formatTimeHM(start) + ' ~ ' + formatTimeHM(end) + '</span>' +
            (occ.isSpan ? '<span>🗓 ' + formatKoreanDate(occ.spanStartDate) + ' ~ ' + formatKoreanDate(occ.spanEndDate) + ' · ' + occ.spanDay + '/' + occ.spanTotal + '일차</span>' : '') +
            (occ.location ? '<span>📍 ' + escapeHtml(occ.location) + '</span>' : '') +
            (occ.remind_minutes_before !== null && occ.remind_minutes_before !== undefined ? '<span>🔔 ' + reminderLabel(occ.remind_minutes_before) + '</span>' : '') +
          '</div>' +
          (occ.memo ? '<p class="schedule-memo">' + escapeHtml(stripAllMarkers(occ.memo)) + '</p>' : '') +
        '</div>' +
        '<button type="button" class="icon-btn small" data-edit="' + escapeHtml(occ.id) + '" title="수정">✏️</button>' +
      '</li>';
  }

  function renderList(occurrences, schoolByDay) {
    if (!occurrences.length) {
      if (isSchoolCalendar()) {
        return emptyState('🏫', '이 기간에는 학교 행사가 없어요', '아래 빠른 입력이나 "새 학교 행사"로 추가해 보세요.');
      }
      return emptyState('🗓️', '이 기간에는 일정이 없어요', '아래 빠른 입력이나 "새 일정"으로 추가해 보세요.');
    }
    const groups = new Map();
    occurrences.forEach((occ) => {
      const k = dateKey(occ.occurrenceStart);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(occ);
    });
    const keys = Array.from(groups.keys()).sort();
    return keys.map((k) => {
      const day = toLocalDate(k, '00:00');
      const items = groups.get(k);
      return '<section class="schedule-group">' +
          '<header class="group-head">' +
            '<strong>' + relativeDayLabel(day) + '</strong>' +
            '<span>' + formatKoreanDate(day, { weekday: true }) + ' · ' + items.length + '개</span>' +
          '</header>' +
          '<ul class="schedule-list">' + items.map((occ) => scheduleItem(occ, schoolByDay)).join('') + '</ul>' +
        '</section>';
    }).join('');
  }

  function renderPreview() {
    const box = container.querySelector('#nlp-preview');
    if (!box) return;
    if (!preview) { box.innerHTML = ''; return; }
    if (!preview.ok) {
      box.innerHTML = '<div class="preview-card error">' + escapeHtml(preview.reason) + '</div>';
      return;
    }
    const warnings = preview.warnings.length
      ? '<ul class="preview-warnings">' + preview.warnings.map((w) => '<li>' + escapeHtml(w) + '</li>').join('') + '</ul>'
      : '';
    box.innerHTML =
      '<div class="preview-card">' +
        '<div class="preview-head"><span class="badge badge-actual">해석 결과</span>' +
          (isSchoolCalendar() ? '<span class="badge badge-school">🏫 학교 행사로 저장</span>' : '') +
          '<button type="button" class="icon-btn small" data-preview="close">✕</button></div>' +
        '<p class="preview-title">' + escapeHtml(preview.title) + '</p>' +
        '<p class="preview-line">🗓 ' + escapeHtml(formatKoreanDate(preview.start, { weekday: true })) +
          (preview.spanEnd ? ' ~ ' + escapeHtml(formatKoreanDate(preview.spanEnd, { weekday: true })) + ' (' + (Math.round((new Date(preview.spanEnd) - new Date(preview.start)) / 86400000) + 1) + '일)' : '') +
          ' ' + formatTimeHM(preview.start) + ' ~ ' + formatTimeHM(preview.end) + '</p>' +
        (preview.location ? '<p class="preview-line">📍 ' + escapeHtml(preview.location) + '</p>' : '') +
        '<p class="preview-line">🔔 ' + (preview.remindMinutes === null ? '알림 없음' : reminderLabel(preview.remindMinutes)) +
          (preview.recurrence !== 'none' ? ' · ' + RECURRENCES[preview.recurrence] : '') + '</p>' +
        warnings +
        '<div class="preview-actions">' +
          '<button type="button" class="btn ghost small" data-preview="edit">수정해서 저장</button>' +
          '<button type="button" class="btn primary small" data-preview="save">이대로 저장</button>' +
        '</div>' +
      '</div>';
  }

  async function savePreview() {
    if (!preview || !preview.ok) return;
    try {
      await app.store.save('schedules', {
        id: uuid(),
        title: preview.title,
        start_at: preview.start.toISOString(),
        end_at: preview.end.toISOString(),
        location: preview.location || '',
        priority: preview.priority,
        memo: withSchoolEventMarker(withSpanMarker('', preview.spanEnd), isSchoolCalendar()),
        recurrence: preview.recurrence,
        remind_minutes_before: preview.remindMinutes,
        is_completed: false,
        notified_at: null,
        created_at: new Date().toISOString(),
      });
      preview = null;
      renderPreview();
      const input = container.querySelector('#nlp-input');
      if (input) input.value = '';
      app.toast(isSchoolCalendar() ? '학교 행사를 저장했어요.' : '일정을 저장했어요.', 'success');
    } catch (err) {
      toast('저장하지 못했어요: ' + err.message, 'error');
    }
  }

  function render() {
    if (!container) return;
    const range = rangeForFilter();
    const source = visibleSchedules();
    const occurrences = expandSchedules(source, range.start, range.end);
    const calendarOccurrences = expandSchedules(
      source,
      new Date(cursor.getFullYear(), cursor.getMonth(), 1),
      new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59)
    );
    const weekCount = new Set(
      expandSchedules(source, rangeForFilterWeek().start, rangeForFilterWeek().end)
        .filter((o) => !o.is_completed)
        .map((o) => String(o.id))
    ).size;

    // 개인 일정 캘린더: 같은 날 학교 행사가 있으면 위험을 먼저 알려 줍니다.
    const schoolByDay = isPersonalCalendar() ? schoolEventsByDay(range) : null;
    const overlaps = schoolByDay ? findSchoolOverlaps(occurrences, schoolByDay) : [];
    const personalCountByDay = new Map();
    occurrences.forEach((occ) => {
      const k = dateKey(occ.occurrenceStart);
      personalCountByDay.set(k, (personalCountByDay.get(k) || 0) + 1);
    });

    const schoolCal = isSchoolCalendar();
    const headTitle = schoolCal ? '🏫 학교행사 캘린더' : (isPersonalCalendar() ? '📅 일정관리 캘린더' : '📅 일정 캘린더');
    const headDesc = schoolCal
      ? '학교 행사만 모아 보여 드려요'
      : (isPersonalCalendar()
        ? '쌤작업실 개인 일정만 보여 드려요 · 학교 행사는 🏫 학교행사 비서에서 따로 봐요'
        : '모든 일정을 보여 드려요');
    const countLabel = schoolCal ? '이번 주 남은 학교 행사' : '이번 주 남은 일정';
    const addLabel = schoolCal ? '+ 새 학교 행사' : '+ 새 일정';
    const placeholder = schoolCal
      ? '예: 다음 주 화요일 학예회 오전 9시 · 이번 달 현장체험학습'
      : '예: 내일 오후 3시 학부모 상담 · 매주 월요일 9시 회의';

    container.innerHTML =
      '<div class="schedule-view' + (schoolCal ? ' school-calendar' : '') + '">' +
        '<header class="schedule-head" id="schedule-head">' +
          '<h2 class="schedule-head-title">' + headTitle + '</h2>' +
          '<p class="schedule-head-desc">' + headDesc + '</p>' +
          (schoolCal
            ? '<div class="neis-import-bar" id="neis-import-bar">' +
                '<button type="button" class="btn accent small" id="neis-import"' + (neisBusy ? ' disabled' : '') + '>' +
                  (neisBusy ? '불러오는 중…' : '🏫 나이스 학사일정 불러오기') + '</button>' +
                '<span class="neis-import-hint">' + escapeHtml(monthLabel(cursor.getFullYear(), cursor.getMonth() + 1)) +
                  ' · ' + escapeHtml('충남 당진 송산초') + ' 학사일정을 가져와요</span>' +
              '</div>'
            : '') +
        '</header>' +
        (overlaps.length
          ? '<section class="school-overlap-banner" id="school-overlap-banner" role="status">' +
              '<p class="school-overlap-title">⚠️ 같은 날 학교 행사가 있어요</p>' +
              '<ul class="school-overlap-list">' +
                overlaps.slice(0, 5).map((day) =>
                  '<li><strong>' + escapeHtml(day.names.join(', ')) + '</strong>' +
                    '<span>' + escapeHtml(formatKoreanDate(toLocalDate(day.dateKey, '00:00'), { weekday: true })) +
                      ' · 개인 일정 ' + (personalCountByDay.get(day.dateKey) || 0) + '개</span></li>'
                ).join('') +
                (overlaps.length > 5 ? '<li class="school-overlap-more">외 ' + (overlaps.length - 5) + '일 더 있어요</li>' : '') +
              '</ul>' +
            '</section>'
          : '') +
        '<div class="schedule-summary">' +
          '<div><strong>' + weekCount + '</strong><span>' + countLabel + '</span></div>' +
          '<button type="button" class="btn primary small" id="add-schedule">' + addLabel + '</button>' +
        '</div>' +
        '<form class="nlp-bar" id="nlp-form">' +
          '<input id="nlp-input" placeholder="' + placeholder + '" autocomplete="off">' +
          '<button type="submit" class="btn accent small">해석</button>' +
        '</form>' +
        '<p class="nlp-hint">날짜·시간·반복을 문장으로 적으면 자동으로 나눠요. 저장 전에 결과를 확인하세요.</p>' +
        '<div id="nlp-preview"></div>' +
        '<div class="segmented" id="schedule-filters">' +
          ['today:오늘', 'week:이번 주', 'month:이번 달', 'all:전체'].map((pair) => {
            const [value, label] = pair.split(':');
            return '<button type="button" data-filter="' + value + '" class="' + (filter === value && !selectedDay ? 'active' : '') + '">' + label + '</button>';
          }).join('') +
        '</div>' +
        (selectedDay ? '<div class="selected-day-bar"><span>📌 ' + formatKoreanDate(toLocalDate(selectedDay, '00:00'), { weekday: true }) + '</span><button type="button" id="clear-day">해제</button></div>' : '') +
        '<div class="schedule-grid">' +
          renderCalendar(calendarOccurrences) +
          '<div class="schedule-list-wrap">' + renderList(occurrences, schoolByDay) + '</div>' +
        '</div>' +
      '</div>';

    renderPreview();

    const neisButton = container.querySelector('#neis-import');
    if (neisButton) neisButton.addEventListener('click', () => { importNeisMonth(); });

    container.querySelector('#add-schedule').addEventListener('click', () => {
      const start = selectedDay ? toLocalDate(selectedDay, '09:00') : new Date();
      if (!selectedDay) start.setMinutes(0, 0, 0);
      openScheduleModal(app, { defaults: { start, end: new Date(start.getTime() + 3600000) } });
    });

    container.querySelector('#nlp-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const input = container.querySelector('#nlp-input');
      const text = String(input.value || '').trim();
      if (!text) {
        toast('일정 내용을 적어 주세요.');
        return;
      }
      preview = parseScheduleText(text, new Date());
      renderPreview();
      if (preview.ok) {
        const box = container.querySelector('#nlp-preview');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    container.querySelector('#nlp-preview').addEventListener('click', (event) => {
      const action = event.target.closest('[data-preview]');
      if (!action) return;
      const kind = action.getAttribute('data-preview');
      if (kind === 'close') { preview = null; renderPreview(); }
      if (kind === 'save') savePreview();
      if (kind === 'edit' && preview && preview.ok) {
        openScheduleModal(app, {
          defaults: {
            title: preview.title,
            start: preview.start,
            end: preview.end,
            spanEnd: preview.spanEnd || null,
            location: preview.location,
            priority: preview.priority,
            remind: preview.remindMinutes,
          },
        });
        preview = null;
        renderPreview();
      }
    });

    container.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = btn.getAttribute('data-filter');
        selectedDay = null;
        if (filter === 'month') cursor = new Date();
        render();
      });
    });

    const clear = container.querySelector('#clear-day');
    if (clear) {
      clear.addEventListener('click', () => { selectedDay = null; filter = 'today'; render(); });
    }

    container.querySelectorAll('[data-cal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-cal');
        if (action === 'prev') { cursor = addMonths(cursor, -1); selectedDay = null; }
        if (action === 'next') { cursor = addMonths(cursor, 1); selectedDay = null; }
        if (action === 'today') { cursor = new Date(); selectedDay = null; filter = 'today'; }
        render();
      });
    });

    container.querySelectorAll('[data-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-day');
        selectedDay = selectedDay === k ? null : k;
        render();
      });
    });

    container.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', async (event) => {
        event.stopPropagation();
        const id = btn.getAttribute('data-toggle');
        const schedule = schedules().find((s) => String(s.id) === String(id));
        if (!schedule) return;
        try {
          await app.store.patch('schedules', id, { is_completed: !schedule.is_completed });
          app.toast(!schedule.is_completed ? '완료로 표시했어요.' : '완료를 취소했어요.', 'success');
        } catch (err) {
          toast('바꾸지 못했어요: ' + err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const id = btn.getAttribute('data-edit');
        const schedule = schedules().find((s) => String(s.id) === String(id));
        if (schedule) openScheduleModal(app, { schedule });
      });
    });

    container.querySelectorAll('.schedule-item').forEach((item) => {
      item.addEventListener('click', () => {
        const id = item.getAttribute('data-schedule');
        const schedule = schedules().find((s) => String(s.id) === String(id));
        if (schedule) openScheduleModal(app, { schedule });
      });
    });
  }

  /* ── 나이스 학사일정 가져오기 (학교행사 비서 전용) ─────────────── */

  /** 지금 달력에 보이는 달(또는 이번 달)의 송산초 학사일정을 학교행사로 저장 */
  async function importNeisMonth() {
    if (neisBusy) return;
    neisBusy = true;
    const button = container ? container.querySelector('#neis-import') : null;
    if (button) {
      button.disabled = true;
      button.textContent = '불러오는 중…';
    }
    try {
      const year = cursor.getFullYear();
      const month = cursor.getMonth() + 1;
      const result = await fetchSchoolSchedule({ year, month });
      if (!result.ok) {
        toast(result.emptyHint || result.message || '학사일정을 불러오지 못했어요', 'error');
        return;
      }
      if (!result.items.length) {
        app.toast(monthLabel(year, month) + '에는 나이스에 등록된 학사일정이 없어요.');
        return;
      }
      const fresh = findNewEvents(result.items, schedules());
      const skipped = result.items.length - fresh.length;
      let added = 0;
      for (let i = 0; i < fresh.length; i += 1) {
        const row = toScheduleRow(fresh[i], { id: uuid(), now: new Date() });
        if (!row) continue;
        await app.store.save('schedules', row);
        added += 1;
      }
      if (added) {
        // 가져온 행사가 바로 보이도록 이번 달 보기로 바뀝니다
        filter = 'month';
        selectedDay = null;
        render();
        app.toast(
          '나이스 학사일정 ' + added + '건을 학교행사 캘린더에 담았어요.' +
            (skipped ? ' (이미 있는 ' + skipped + '건은 건너뛰었어요)' : ''),
          'success'
        );
      } else {
        app.toast('이미 다 받아 두었어요 — 새로 추가할 학사일정이 없어요.');
      }
    } catch (err) {
      toast('학사일정을 불러오지 못했어요: ' + (err && err.message ? err.message : err), 'error');
    } finally {
      neisBusy = false;
      // 버튼을 원래 문구·사용 가능 상태로 되돌림 (불러오는 동안 다시 그려졌을 수 있어 화면을 한 번 freshen)
      if (container) render();
    }
  }

  function rangeForFilterWeek() {
    const now = new Date();
    const monday = addDays(startOfDay(now), -((now.getDay() + 6) % 7));
    return { start: monday, end: new Date(addDays(monday, 7).getTime() - 1) };
  }

  return {
    mount(target) {
      container = target;
      render();
    },
    update() {
      render();
    },
    destroy() {
      container = null;
    },
  };
}
