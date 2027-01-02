/**
 * 일정 표시 도우미 — 비서실 schedules 행과 교무수첩(읽기 전용) 일정을 같은 모양으로 맞춘다.
 */
import { kstKey, kstParts, hmLabel } from './ui.js';

export function cleanMemo(memo) {
  return String(memo || '')
    .replace(/\[학교행사\]/g, ' ')
    .replace(/\[\[span:\d{4}-\d{2}-\d{2}\]\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scheduleToEvent(row) {
  if (!row || !row.start_at) return null;
  const startKey = kstKey(row.start_at);
  if (!startKey) return null;
  let endKey = kstKey(row.end_at) || startKey;
  const span = /\[\[span:(\d{4}-\d{2}-\d{2})\]\]/.exec(row.memo || '');
  if (span && span[1] > endKey) endKey = span[1];
  if (endKey < startKey) endKey = startKey;
  const p = kstParts(row.start_at);
  const allDay = Boolean(p && p.hh === 0 && p.mm === 0);
  return {
    id: String(row.id),
    kind: 'schedule',
    title: String(row.title || ''),
    startKey,
    endKey,
    time: allDay ? '' : hmLabel(row.start_at),
    memo: cleanMemo(row.memo),
    isSchool: /\[학교행사\]/.test(row.memo || ''),
    rawMemo: row.memo || '',
  };
}

export function mergedEvents(schedules, diaryEvents) {
  const list = [];
  (schedules || []).forEach((row) => {
    const ev = scheduleToEvent(row);
    if (ev) list.push(ev);
  });
  (diaryEvents || []).forEach((ev) => {
    if (ev && ev.startKey) list.push(ev);
  });
  list.sort((a, b) => {
    const byDay = String(a.startKey).localeCompare(String(b.startKey));
    if (byDay !== 0) return byDay;
    return String(a.time || '').localeCompare(String(b.time || ''));
  });
  return list;
}

export function eventsOnDay(events, dayKey) {
  return (events || []).filter((ev) => ev.startKey <= dayKey && dayKey <= ev.endKey);
}

export function upcomingEvents(events, todayKey, limit) {
  const list = (events || [])
    .filter((ev) => ev.endKey >= todayKey)
    .sort((a, b) => {
      const aa = a.startKey < todayKey ? todayKey : a.startKey;
      const bb = b.startKey < todayKey ? todayKey : b.startKey;
      const byDay = aa.localeCompare(bb);
      if (byDay !== 0) return byDay;
      return String(a.time || '').localeCompare(String(b.time || ''));
    });
  return typeof limit === 'number' ? list.slice(0, limit) : list;
}

/** 달력에 표시할 날짜별 이벤트 종류 (교무수첩 / 학교행사 / 개인) */
export function dayMarkers(events, dayKey) {
  let school = false;
  let personal = false;
  let diary = false;
  (events || []).forEach((ev) => {
    if (ev.startKey <= dayKey && dayKey <= ev.endKey) {
      if (ev.kind === 'diary') diary = true;
      else if (ev.isSchool) school = true;
      else personal = true;
    }
  });
  return { school, personal, diary };
}
