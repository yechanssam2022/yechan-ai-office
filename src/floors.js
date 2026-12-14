/**
 * 8층 빌딩 · 층별 안내 (화면용)
 * ------------------------------------------------------------
 *  · 1F 카페, 8F 스카이라운지 자료실은 공개 층입니다.
 *  · 2F~7F는 3D 구경은 누구나, 업무·일정 데이터 열람은 쌤작업실 로그인 후에만 열립니다.
 */

export const FLOORS = [
  {
    n: 8, key: 'sky', name: '스카이라운지', sub: '공개 자료실 · 베스트셀러 서가',
    emoji: '📚', public: true,
    desc: '통유리 스카이라운지 · 낮/노을/밤 하늘 · 하프 베스트셀러 서가 · 천체망원경 · ❤️ 금빛 별',
  },
  {
    n: 7, key: 'ceo', name: '대표실', sub: '쌤작업실 · 쌤작업실',
    emoji: '👔', public: false,
    desc: '달붕이 리셉션 · 문 닫힌 대표 집무실(CEO 스위트) · 송산초 급식 보드 · 종합 달력/결재',
  },
  {
    n: 6, key: 'meeting', name: '회의실', sub: '피클 · 느림표 · 클로드 · 지피티 4자 비교',
    emoji: '🧭', public: false,
    desc: '매일 아침 07:00 정기회의 · 12석 대형 회의 테이블 · 팀별 명패 · 발표대 · 대형 전광판',
  },
  {
    n: 5, key: 'gpt', name: '지피티', sub: 'ChatGPT · Codex 전용실',
    emoji: '✨', public: false,
    desc: '에메랄드·화이트 랩 · 데이터 차트 월 · AI 코어 · 4석 분석 워크스테이션',
  },
  {
    n: 4, key: 'claude', name: '클로드', sub: '개발 · 분석실',
    emoji: '🛠', public: false,
    desc: '다크 슬레이트 개발실 · 코드/터미널 월 · 서버룸 · 4석 듀얼 모니터 워크스테이션',
  },
  {
    n: 3, key: 'muse', name: '뮤즈 (느림표)', sub: '인스타·스레드·릴스 · SNS 성장',
    emoji: '🐢', public: false,
    desc: '느림표의 크리에이티브 스튜디오 · 인스타·스레드 네온 전광판 · 촬영 스튜디오 · 4석 데스크',
  },
  {
    n: 2, key: 'pickle', name: '피클', sub: '달붕이 & 피클 비서실',
    emoji: '🥒', public: false,
    desc: '세이지·화이트 연구실 · 여섯 비서의 책상과 달붕이 총괄석 · 피클 회의실 · 휴게실',
  },
  {
    n: 1, key: 'cafe', name: '카페', sub: '누구나 입장 · 공개 방명록',
    emoji: '☕', public: true,
    desc: '프리미엄 우드 카페 · 스터디룸 · 앉아서 이야기하는 손님 · 커피·거울 꾸미기 · O·X 퀴즈 · 방명록',
  },
];

export function floorByNum(n) {
  return FLOORS.find((f) => f.n === Number(n)) || FLOORS[FLOORS.length - 1];
}

export function isPublicFloor(n) {
  const f = floorByNum(n);
  return !!(f && f.public);
}

export const DEFAULT_FLOOR_GUEST = 1;
export const DEFAULT_FLOOR_OWNER = 2;
