/**
 * AI 비서실 설정 파일
 * ------------------------------------------------------------
 * Supabase를 연결하려면 아래 두 값을 채워 주세요.
 *   supabaseUrl     : Supabase 프로젝트 URL  (예: https://abcdefgh.supabase.co)
 *   supabaseAnonKey : Supabase anon(public) key
 *
 * 두 값이 비어 있으면 자동으로 "데모 모드"로 실행됩니다.
 * 데모 모드에서는 모든 데이터가 이 브라우저(localStorage)에만 저장되고,
 * 3D 비서실과 모든 화면을 그대로 미리 볼 수 있습니다.
 *
 * ⚠️ service_role(비밀) 키는 절대 여기에 넣지 마세요. anon key만 사용합니다.
 */
export const APP_CONFIG = {
  officeTitle: '쌤작업실 X 느린학습자 배움연구소',
  ownerName: '쌤작업실',
  blogName: '느린학습자 배움연구소',
  blogUrl: 'https://blog.naver.com/yechanssam',
  timezone: 'Asia/Seoul',

  // ── Supabase 연결 정보 (여기만 채우면 실시간 DB 모드) ──────────
  supabaseUrl: 'https://kpdxrmvclmgyesnzgngp.supabase.co',
  supabaseAnonKey: 'sb_publishable_qPd-Iem4xzD4nZ1C7khalw_TFS3Si1d',

  // ── 웹 푸시 (선택) ───────────────────────────────────────────
  // VAPID 공개키. 비워 두면 푸시 구독 등록은 비활성화되고,
  // "앱을 열어 둔 동안의 알림"만 동작합니다.
  // ⚠️ 공개키만 둡니다. 개인키(VAPID private key)는 절대 이 폴더에 넣지 마세요.
  vapidPublicKey: 'BPAuBVCi7D0-hC1016pb_9RyY5V0sQzTjK_tfOZlTTC2WAnsXS8OedTPBS13J0kkXvK4EovlBDQXB6B54veSMFI',

  demoStorageKey: 'yechan-ai-office:demo:v2',

  // 데모 모드에서 새 일정/업무의 기준 날짜 (없으면 오늘)
  demoNow: null,
};

export function isSupabaseConfigured() {
  const url = String(APP_CONFIG.supabaseUrl || '').trim();
  const key = String(APP_CONFIG.supabaseAnonKey || '').trim();
  return /^https:\/\/.+\.supabase\.co\/?$/.test(url) && key.length > 30;
}

export const STATUSES = ['대기', '진행 중', '검토 대기', '완료'];

export const STATUS_META = {
  '대기': { color: '#b08d74', bg: '#f4e9dc', dot: '#c9a78c', bubble: '기다리고 있어요' },
  '진행 중': { color: '#2f7d72', bg: '#dff0ec', dot: '#43a596', bubble: '열심히 일하는 중…' },
  '검토 대기': { color: '#a86a1f', bg: '#fbedd5', dot: '#e0a13a', bubble: '확인 부탁드려요!' },
  '완료': { color: '#4b7a4f', bg: '#e3f1e2', dot: '#6aa86f', bubble: '완료했어요 ✓' },
};

export const PRIORITIES = {
  high: { label: '높음', color: '#c9563f', bg: '#fbe3dd' },
  medium: { label: '보통', color: '#a06a2c', bg: '#f8ecd8' },
  low: { label: '낮음', color: '#5b7a86', bg: '#e4eef1' },
};

export const RECURRENCES = {
  none: '반복 없음',
  daily: '매일',
  weekly: '매주',
  monthly: '매월',
};

export const ASSISTANT_COLORS = [
  '#e08a5b', '#7aa8a0', '#c98aa8', '#8f9bd4', '#d4b25e',
  '#8bb86a', '#b08d74', '#6fa8c9', '#c97b6a', '#9a8ac9',
];

/* ── 3D 클레이 마스코트 꾸미기 ────────────────────────────────
 * 2026-12-13 캐릭터 전면 개편: 사람 동료 → 말랑한 클레이 마스코트.
 * 저장 키(style)는 예전 데이터와 호환되도록 그대로 두고, 모습만 마스코트로 바뀝니다.
 *   classic = 곰돌이 · bob = 토끼 · ponytail = 여우 · parted = 고양이 · glasses_pro = 새싹
 * 선택값은 assistants.automation_rules.avatar = { style, accessory } 에 저장됩니다.
 */
export const CHARACTER_STYLES = {
  classic: {
    label: '곰돌이', emoji: '🐻', summary: '노란 곰돌이', description: '둥근 귀와 볼터치가 귀여운 노란 곰돌이 마스코트',
  },
  bob: {
    label: '토끼', emoji: '🐰', summary: '연보라 토끼', description: '긴 귀가 살랑거리는 연보라 토끼 마스코트',
  },
  ponytail: {
    label: '여우', emoji: '🦊', summary: '주황 여우', description: '뾰족한 귀와 복슬 꼬리가 매력인 주황 여우',
  },
  parted: {
    label: '고양이', emoji: '🐱', summary: '복숭아 고양이', description: '수염과 동그란 코가 귀여운 복숭아 고양이',
  },
  glasses_pro: {
    label: '새싹', emoji: '🌱', summary: '민트 새싹', description: '머리 위 새싹이 쏙 올라온 민트 새싹 마스코트',
  },
  turtle: {
    label: '거북이', emoji: '🐢', summary: '새싹 거북이', description: '초록 등껍질과 머리 위 새싹이 달린 느림표 거북이 마스코트',
  },
};

export const CHARACTER_STYLE_ORDER = ['classic', 'bob', 'ponytail', 'parted', 'glasses_pro', 'turtle'];

export const CHARACTER_ACCESSORIES = {
  none: { label: '기본', description: '액세서리 없이 깔끔하게' },
  glasses: { label: '안경', description: '동그란 안경을 하나 더' },
  headset: { label: '헤드셋', description: '마이크가 달린 업무용 헤드셋' },
  necktie: { label: '넥타이', description: '넥타이(스카프)로 포인트' },
};

export const CHARACTER_ACCESSORY_ORDER = ['none', 'glasses', 'headset', 'necktie'];

export const AUTOMATION_TYPES = {
  daily_briefing: { label: '아침 브리핑', fields: ['time'] },
  schedule_reminder: { label: '일정 알림', fields: ['minutes_before'] },
  todo_reminder: { label: '할 일 알림', fields: [] },
  weekly_report: { label: '주간 보고서', fields: ['weekday', 'time'] },
  blog_alert: { label: '블로그 급증·급감 알림', fields: ['threshold_percent'] },
  stats_snapshot: { label: '통계 정리', fields: ['time'] },
};
