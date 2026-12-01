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
  writing: {
    label: '글 정리 · 안내문',
    emoji: '✍️',
    color: '#9b7fd4',
    view: null,
    description: '대충 적은 메모도 선생님·학부모 안내 메시지로 깔끔하게 다듬어 줘요',
    quickPrompts: [
      '목요일 도예수업 시간·준비물 담임선생님 안내 메시지 다듬어 줘',
      '결산·계획 제출 마감 리마인드 공지 문구 써 줘',
      '학부모 상담 일정 안내 문자 깔끔하게 정리해 줘',
    ],
    defaultAutomation: [],
  },
  worksheet: {
    label: '맞춤 학습지',
    emoji: '📝',
    color: '#e0798c',
    view: null,
    description: '아이의 학년·어려워하는 부분에 맞춰 활동지 구성을 잡고 A4 인쇄용 파일까지 챙겨요',
    quickPrompts: [
      '받아쓰기 자꾸 틀리는 2학년 아이 활동지 구성해 줘',
      '문장제 문제 단계별로 나눈 학습지 만들어 줘',
      '이번 단원 기초학력 보충 학습지 A4로 뽑아 줘',
    ],
    defaultAutomation: [],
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
  learning: {
    label: '학습자료 연구',
    emoji: '📚',
    color: '#8f9bd4',
    view: null,
    description: '학습지·활동지·지도 자료를 찾아 아이 수준에 맞게 정리해요',
    quickPrompts: [
      '문장제 지도 활동지 후보를 정리해 줘',
      '받아쓰기 오류 유형별 연습 자료를 찾아 줘',
      '이번 단원 기초학력 보충 자료를 모아 줘',
    ],
    defaultAutomation: [
      { type: 'daily_briefing', enabled: true, time: '07:30' },
    ],
  },
  admin: {
    label: '가정·행정',
    emoji: '🧾',
    color: '#c98aa8',
    view: null,
    description: '가정통신문·제출 서류·학사일정 마감과 집안 살림 일정을 챙겨요',
    quickPrompts: [
      '이번 주 가정통신문과 제출물을 정리해 줘',
      '이번 달 마감되는 서류를 알려 줘',
      '집안 살림 일정을 이번 주에 맞춰 정리해 줘',
    ],
    defaultAutomation: [
      { type: 'schedule_reminder', enabled: true, minutes_before: 30 },
    ],
  },
  content: {
    label: '홍보·콘텐츠',
    emoji: '🎨',
    color: '#d4b25e',
    view: null,
    description: '블로그·인스타에 올릴 카드뉴스 문구와 홍보 아이디어를 준비해요',
    quickPrompts: [
      '이번 주 카드뉴스 문구 3개를 써 줘',
      '연구소 소개 글을 짧게 써 줘',
      '블로그 글을 인스타용으로 줄여 줘',
    ],
    defaultAutomation: [
      { type: 'weekly_report', enabled: true, weekday: 5, time: '17:00' },
    ],
  },
  school_event: {
    label: '학교 행사 알림',
    emoji: '🏫',
    color: '#6b9ed4',
    view: 'schedule',
    description: '온전히 학교 행사만 따로 모아 챙기고 알림해 줘요',
    quickPrompts: [
      '이번 달 학교 행사 등록해 줘',
      '이번 주 학교 행사만 알려 줘',
      '학예회·현장체험학습 알림 1시간 전으로',
    ],
    defaultAutomation: [
      { type: 'daily_briefing', enabled: true, time: '07:00' },
      { type: 'schedule_reminder', enabled: true, minutes_before: 60 },
    ],
  },
  todo: {
    label: '해야할일 관리',
    emoji: '✅',
    color: '#d49a56',
    view: 'todo',
    description: '투두리스트 할 일을 마감 전까지 완료할 때까지 계속 챙겨 알려 줘요',
    quickPrompts: [
      '이번 주 금요일까지 제출할 서류 추가해 줘',
      '아직 안 끝난 해야할 일 보여 줘',
      '오늘 마감인 할 일 다시 알려 줘',
    ],
    defaultAutomation: [
      { type: 'todo_reminder', enabled: true },
    ],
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
