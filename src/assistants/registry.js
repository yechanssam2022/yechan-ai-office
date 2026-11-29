/**
 * 비서 종류(역할) 레지스트리
 * ------------------------------------------------------------
 * 새 비서를 추가할 때 역할(role)에 따라 전용 뷰와 기본 자동화 규칙이 정해집니다.
 * 여기에 항목을 추가하면 새 종류의 비서도 바로 만들 수 있습니다.
 * (기존 비서의 업무·메시지 데이터는 역할과 무관하게 그대로 보존됩니다.)
 */

export const ASSISTANT_KINDS = {
  schedule: {
    label: '일정관리',
    emoji: '📅',
    color: '#e08a5b',
    view: 'schedule',
    description: '일정·할 일을 정리하고 때가 되면 알려 줘요',
    quickPrompts: [
      '내일 오후 3시 학부모 상담 잡아 줘',
      '이번 주 일정 정리해 줘',
      '다음 주 화요일 4시 수업 준비 알림 30분 전으로',
    ],
    defaultAutomation: [
      { type: 'daily_briefing', enabled: true, time: '07:00' },
      { type: 'schedule_reminder', enabled: true, minutes_before: 10 },
    ],
  },
  blog: {
    label: '블로그 관리',
    emoji: '📊',
    color: '#7aa8a0',
    view: 'blog',
    description: '블로그 성과를 기록하고 주제·성장 전략을 제안해요',
    quickPrompts: [
      '이번 주 블로그 성과 정리해 줘',
      '다음 주 추천 주제 3개 제안해 줘',
      '인기글 흐름 분석해 줘',
    ],
    defaultAutomation: [
      { type: 'weekly_report', enabled: true, weekday: 0, time: '19:00' },
      { type: 'blog_alert', enabled: true, threshold_percent: 50 },
    ],
  },
  custom: {
    label: '일반 업무',
    emoji: '🤖',
    color: '#8f9bd4',
    view: null,
    description: '채팅과 업무 보드로 함께 일해요',
    quickPrompts: ['맡은 업무를 정리해 줘', '오늘 할 일을 알려 줘'],
    defaultAutomation: [],
  },
};

export function getKind(role) {
  return ASSISTANT_KINDS[role] || ASSISTANT_KINDS.custom;
}

export function kindOptions() {
  return Object.keys(ASSISTANT_KINDS).map((key) => ({
    value: key,
    label: ASSISTANT_KINDS[key].label,
    emoji: ASSISTANT_KINDS[key].emoji,
    description: ASSISTANT_KINDS[key].description,
  }));
}

export function viewForRole(role) {
  return getKind(role).view;
}

export function roleLabel(role) {
  return getKind(role).label;
}

export function defaultAutomation(role) {
  const kind = getKind(role);
  return kind.defaultAutomation.map((rule, index) => Object.assign({ id: 'rule-' + index + '-' + Date.now() }, rule));
}
