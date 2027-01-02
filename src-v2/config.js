/**
 * 쌤작업실 AI 비서실 v2 설정
 * ------------------------------------------------------------
 * · Supabase 공개(publishable) 키만 둡니다. 비밀(secret/service_role) 키는 절대 넣지 않습니다.
 * · 아래 snapshots 값은 공식 API 가 없거나(블로그·인스타) 조회 권한이 없을 때(홈페이지 이벤트)
 *   화면에 "스냅샷" 이라고 정직하게 표시하며 쓰는 마지막 확인값입니다.
 */
export const APP_CONFIG = {
  officeTitle: '쌤작업실 AI 비서실',
  blogName: '느린학습자 배움연구소',
  timezone: 'Asia/Seoul',

  // ── Supabase (비서실 본체) ────────────────────────────────
  supabaseUrl: 'https://kpdxrmvclmgyesnzgngp.supabase.co',
  supabaseAnonKey: 'sb_publishable_qPd-Iem4xzD4nZ1C7khalw_TFS3Si1d',

  // ── 웹 푸시 VAPID 공개키 ─────────────────────────────────
  vapidPublicKey: 'BPAuBVCi7D0-hC1016pb_9RyY5V0sQzTjK_tfOZlTTC2WAnsXS8OedTPBS13J0kkXvK4EovlBDQXB6B54veSMFI',

  // ── 비서실 방 ────────────────────────────────────────────
  // 4자 단톡방은 room_messages.room = '6f' (기존 6F 회의실과 같은 방)
  groupRoom: '6f',
  // 총괄(피클) 비서가 아직 DB에 없을 때 채널을 만들기 위한 기본값
  chiefAssistantDefaults: {
    name: '총괄 비서 (피클)',
    role: 'chief',
    emoji: '🥒',
    color: '#4FB185',
  },

  // ── 교무수첩(2027 특수교사 웹 교무수첩) 읽기 전용 연동 ──
  // 교무수첩은 공개 앱이라 아래 주소·publishable 키는 공개 정보입니다.
  // 로그인한 본인의 접근 토큰이 있을 때만, 본인(user_id) 행 하나만 읽습니다.
  diary: {
    name: '교무수첩',
    appUrl: 'https://special-ed-diary-2027.vercel.app/',
    supabaseUrl: 'https://cweitqlqxxgjuayauldr.supabase.co',
    publishableKey: 'sb_publishable_Kjy5wfrtD52QhSh5UmF2dw_xJLKrP3Q',
  },

  // ── 스냅샷(공식 API 없음 / 조회 권한 없음) ───────────────
  snapshots: {
    blog: {
      neighbors: 5233,
      posts: 37,
      asOf: '2027-01-02',
      note: '네이버 블로그는 공식 통계 API 가 없어 최신 확인값(2027-01-02)을 스냅샷으로 보여요. 공개 글 수는 비서실 DB(blog_posts)에서 실시간으로 확인해요.',
    },
    instagram: {
      handle: '@setstudioo',
      followers: 10160,
      display: '1만+',
      asOf: '2027-01-02',
      note: '인스타그램 프로필에서 마지막으로 확인한 값(2027-01-02)이에요. 홈페이지 표기 규칙에 따라 겉표기는 1만+ 로 보여요.',
    },
    homepage: {
      visits: 3081,
      todayVisits: 93,
      resourceClicks: 3136,
      totalEvents: 8425,
      asOf: '2027-01-02 18:42',
      note: '비서실 계정에 homepage_events 표 읽기 권한이 없어 실시간 조회 대신 마지막 스냅샷을 보여요.',
    },
    // blog_daily_stats 실측(actual) 최근 14개 — 실시간 조회 실패 시에만 사용
    blogStats: [
      ['2026-11-26', 47, 35], ['2026-11-27', 105, 64], ['2026-11-28', 268, 153],
      ['2026-11-29', 355, 160], ['2026-11-30', 93, 53], ['2026-12-01', 261, 134],
      ['2026-12-02', 349, 151], ['2026-12-04', 632, 301], ['2026-12-05', 423, 187],
      ['2026-12-06', 392, 187], ['2026-12-10', 768, 384], ['2026-12-20', 1009, 353],
      ['2026-12-21', 1164, 489], ['2026-12-24', 255, 110],
    ],
  },
};
