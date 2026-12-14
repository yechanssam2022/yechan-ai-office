/**
 * 3D 캐릭터 꾸미기 값 읽기/쓰기
 * ------------------------------------------------------------
 *  - 선택값은 assistants.automation_rules(jsonb) 안의 avatar = { style, accessory } 에 저장합니다.
 *    · 예전 데이터(배열)도 그대로 읽을 수 있도록 두 모양을 모두 지원합니다.
 *        배열              : [ {type:'daily_briefing', ...}, ... ]        (기존)
 *        객체              : { rules: [...], avatar: { style, accessory } } (지금)
 *  - SQL 스키마를 바꾸지 않고 jsonb 한 칸만 사용합니다.
 */
import {
  CHARACTER_STYLES,
  CHARACTER_STYLE_ORDER,
  CHARACTER_ACCESSORIES,
  CHARACTER_ACCESSORY_ORDER,
} from '../config.js';

const ROLE_DEFAULT_STYLES = { schedule: 'classic', blog: 'bob', school_event: 'parted', todo: 'ponytail', writing: 'ponytail', worksheet: 'glasses_pro' };

/* 쌤작업실 대표 모습: 크림 곰돌이 + 안경 + 넥타이 */
export const DIRECTOR_AVATAR = { style: 'classic', accessory: 'necktie', color: '#39435e' };

/** 3D 장면이 그리는 소장 캐릭터용 가짜 비서 정보 (남자 소장 = 쌤작업실) */
export function directorAssistant() {
  return {
    id: 'director-office-head',
    name: '쌤작업실 대표',
    role: 'custom',
    emoji: '👔',
    color: DIRECTOR_AVATAR.color,
    status: '대기',
    automation_rules: { rules: [], avatar: { style: DIRECTOR_AVATAR.style, accessory: DIRECTOR_AVATAR.accessory } },
  };
}

function hashSeed(value) {
  return String(value || 'a').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
}

/** automation_rules(jsonb)에서 규칙 배열만 꺼냅니다. */
export function readRules(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object' && Array.isArray(value.rules)) return value.rules;
  return [];
}

/** automation_rules(jsonb)에 저장된 avatar 원본(없으면 null) */
export function rawAvatar(value) {
  if (value && !Array.isArray(value) && typeof value === 'object' && value.avatar && typeof value.avatar === 'object') {
    return value.avatar;
  }
  return null;
}

/** style/accessory 값을 실제 존재하는 키로 정리합니다. */
export function normalizeAvatar(avatar) {
  const source = avatar && typeof avatar === 'object' ? avatar : {};
  return {
    style: CHARACTER_STYLES[source.style] ? source.style : null,
    accessory: CHARACTER_ACCESSORIES[source.accessory] ? source.accessory : 'none',
  };
}

/**
 * 비서의 캐릭터 모습을 정합니다.
 *  1) 저장된 avatar
 *  2) 역할 기본값 (일정관리 → 깔끔한 숏컷, 블로그 관리 → 단발 오피스)
 *  3) 그 밖에는 비서 id로 5가지 중 하나를 골라 사람마다 다르게
 */
export function readAvatar(assistant) {
  const source = assistant || {};
  const stored = normalizeAvatar(rawAvatar(source.automation_rules));
  let style = stored.style;
  if (!style) {
    style = ROLE_DEFAULT_STYLES[source.role]
      || CHARACTER_STYLE_ORDER[hashSeed(source.id) % CHARACTER_STYLE_ORDER.length]
      || 'classic';
  }
  return { style, accessory: stored.accessory };
}

/** 규칙 배열 + 캐릭터 선택을 automation_rules(jsonb)에 넣을 모양으로 묶습니다. */
export function withAvatar(rules, avatar) {
  const normalized = normalizeAvatar(avatar);
  return {
    rules: Array.isArray(rules) ? rules : readRules(rules),
    avatar: {
      style: normalized.style || 'classic',
      accessory: normalized.accessory || 'none',
    },
  };
}

export function avatarLabel(avatar) {
  const normalized = normalizeAvatar(avatar);
  const style = CHARACTER_STYLES[normalized.style || 'classic'] || CHARACTER_STYLES.classic;
  return style.label;
}

export function defaultAvatarForRole(role, id) {
  return readAvatar({ role, id, automation_rules: null });
}

export { ROLE_DEFAULT_STYLES };
