-- ============================================================
--  AI 비서실 · Supabase 스키마
--  쌤작업실의 AI 비서실 (일정관리 · 블로그 관리)
-- ------------------------------------------------------------
--  사용법
--   1. Supabase 프로젝트 → SQL Editor
--   2. 이 파일 전체를 붙여 넣고 실행
--   3. Project Settings → API 의 URL / anon key 를
--      src/config.js 에 넣기
--
--  보안 원칙
--   - 모든 표는 RLS(Row Level Security)를 켜고,
--     "로그인한 사용자(authenticated)"만 읽고 쓸 수 있습니다.
--   - 로그인하지 않은 anon 역할은 권한을 회수합니다(공개 읽기/쓰기 없음).
--   - anon key는 공개되어도 안전하지만, service_role 키는 절대 웹에 넣지 마세요.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. 테이블
-- ------------------------------------------------------------

-- 비서 (3D 사무실의 직원)
create table if not exists public.assistants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  role text not null default 'custom',              -- schedule | blog | custom ...
  emoji text not null default '🤖',
  color text not null default '#8f9bd4',
  desk_x numeric(6, 2) not null default 0,
  desk_z numeric(6, 2) not null default 0,
  status text not null default '대기'
    check (status in ('대기', '진행 중', '검토 대기', '완료')),
  status_bubble text,
  automation_rules jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 업무 카드
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  assistant_id uuid not null references public.assistants (id) on delete restrict,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  status text not null default '대기'
    check (status in ('대기', '진행 중', '검토 대기', '완료')),
  result_summary text,
  result_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 비서 채팅 메시지
create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  assistant_id uuid not null references public.assistants (id) on delete restrict,
  sender text not null check (sender in ('user', 'assistant')),
  content text not null,
  task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 일정
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  start_at timestamptz not null,
  end_at timestamptz not null,
  location text,
  priority text not null default 'medium'
    check (priority in ('high', 'medium', 'low')),
  memo text,
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  remind_minutes_before integer
    check (remind_minutes_before is null or remind_minutes_before between 0 and 10080),
  is_completed boolean not null default false,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint schedules_time_order check (end_at >= start_at)
);

-- 블로그 일별 통계
create table if not exists public.blog_daily_stats (
  stat_date date primary key,
  views integer not null default 0 check (views >= 0),
  visits integer not null default 0 check (visits >= 0),
  unique_visitors integer not null default 0 check (unique_visitors >= 0),
  search_inflow integer not null default 0 check (search_inflow >= 0),
  main_inflow integer not null default 0 check (main_inflow >= 0),
  data_source text not null default 'estimated'
    check (data_source in ('actual', 'estimated')),
  notes text,
  created_at timestamptz not null default now()
);

-- 블로그 게시글
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  post_url text unique,
  title text not null check (char_length(title) between 1 and 300),
  category text,
  published_date date,
  views integer not null default 0 check (views >= 0),
  inflow_keywords jsonb not null default '[]'::jsonb,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

-- 추천 주제 (중복 방지 이력 포함)
create table if not exists public.blog_topic_recommendations (
  id uuid primary key default gen_random_uuid(),
  topic_title text not null check (char_length(topic_title) between 1 and 200),
  target_keywords text[] not null default '{}',
  rationale text,
  status text not null default 'suggested'
    check (status in ('suggested', 'accepted', 'published', 'skipped')),
  data_basis text not null default 'actual'
    check (data_basis in ('actual', 'estimated')),
  created_at timestamptz not null default now()
);

-- 웹 푸시 구독 기기
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null default '',
  auth text not null default '',
  device_label text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. 인덱스 · 트리거
-- ------------------------------------------------------------

create index if not exists tasks_assistant_status_idx on public.tasks (assistant_id, status);
create index if not exists tasks_updated_idx on public.tasks (updated_at desc);
create index if not exists messages_assistant_created_idx on public.assistant_messages (assistant_id, created_at);
create index if not exists schedules_start_idx on public.schedules (start_at);
create index if not exists schedules_completed_idx on public.schedules (is_completed, start_at);
create index if not exists posts_views_idx on public.blog_posts (views desc);
create index if not exists recommendations_status_idx on public.blog_topic_recommendations (status, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 3. 행 수준 보안 (RLS) — 로그인한 사용자만 접근
-- ------------------------------------------------------------

alter table public.assistants enable row level security;
alter table public.tasks enable row level security;
alter table public.assistant_messages enable row level security;
alter table public.schedules enable row level security;
alter table public.blog_daily_stats enable row level security;
alter table public.blog_posts enable row level security;
alter table public.blog_topic_recommendations enable row level security;
alter table public.push_subscriptions enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'assistants', 'tasks', 'assistant_messages', 'schedules',
    'blog_daily_stats', 'blog_posts', 'blog_topic_recommendations', 'push_subscriptions'
  ]
  loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format(
      'create policy "authenticated_all" on public.%I for all to authenticated using (true) with check (true)',
      t
    );
    -- 로그인하지 않은 공개 접근 차단
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end;
$$;

-- 선택 사항: 특정 이메일 한 명만 허용하고 싶다면 아래 주석을 풀고
-- 이메일을 바꾼 뒤 실행하세요. (기본은 "로그인한 모든 사용자")
-- create or replace policy "authenticated_all" on public.assistants
--   using ((auth.jwt() ->> 'email') = 'yechanssam2022@gmail.com')
--   with check ((auth.jwt() ->> 'email') = 'yechanssam2022@gmail.com');

-- ------------------------------------------------------------
-- 4. 실시간(Realtime) 발행
-- ------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'assistants', 'tasks', 'assistant_messages', 'schedules',
    'blog_daily_stats', 'blog_posts', 'blog_topic_recommendations', 'push_subscriptions'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ------------------------------------------------------------
-- 5. 초기 데이터
--    · 비서 2명
--    · 2026-11-28 확정 통계 (크리에이터 어드바이저에서 확인한 값)
--    · 2026-11-27 전일 값 (11/28 화면의 증가분·증가율에서 역산)
--    · 실시간 조회수 순위 상위 게시글 9건 (2026-11-30 03:42 기준)
-- ------------------------------------------------------------

insert into public.assistants (id, name, role, emoji, color, desk_x, desk_z, status, status_bubble, automation_rules, is_active)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '일정관리 비서', 'schedule', '📅', '#e08a5b', -1.60, -0.55, '대기',
    '오늘 일정을 정리해 두었어요',
    '[{"id":"rule-daily","type":"daily_briefing","enabled":true,"time":"07:00"},
      {"id":"rule-remind","type":"schedule_reminder","enabled":true,"minutes_before":10}]'::jsonb,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '블로그 관리 비서', 'blog', '📊', '#7aa8a0', 0.65, 1.85, '대기',
    '11/28 조회수 268 (+155.2%)',
    '[{"id":"rule-weekly","type":"weekly_report","enabled":true,"weekday":0,"time":"19:00"},
      {"id":"rule-alert","type":"blog_alert","enabled":true,"threshold_percent":50}]'::jsonb,
    true
  )
on conflict (id) do nothing;

insert into public.blog_daily_stats (stat_date, views, visits, unique_visitors, search_inflow, main_inflow, data_source, notes)
values
  ('2026-11-27', 105, 64, 60, 13, 6, 'actual',
   '11/28 화면의 증가분·증가율(268 / +163 / +155.2%)에서 역산한 전일 값'),
  ('2026-11-28', 268, 153, 149, 16, 1, 'actual',
   '크리에이터 어드바이저 일별 확정 데이터 (2026-11-30 03:42 확인)')
on conflict (stat_date) do nothing;

do $$
begin
  if not exists (select 1 from public.blog_posts) then
    insert into public.blog_posts (title, category, views, last_synced_at, inflow_keywords)
    values
      ('경계선지능 아이, 계산은 하는데 수학 문장제는 왜 어려울까요? 문장제 지도법 5단계', '수학', 5, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('느린학습자 특징 7가지, 읽기·쓰기·수학 기초학력에서 이렇게 나타나요', '기초학력', 3, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('난독증부터 기초학력까지, 느린학습자 배움연구소를 시작하다.', '연구소 소개', 2, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('난독증, 이것만은 오해하지 마세요 (오해와 진실 6가지)', '난독증', 1, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('느린학습자(경계선 지능) 기초학력 지도 연수 안내: 읽기·쓰기·수학', '연수 안내', 1, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('받아쓰기만 자꾸 틀리는 아이, 무의미단어 검사로 원인 찾기', '쓰기', 1, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('느린 학습자, 반복학습만으로 부족한 이유｜명시적 교수와 안내된 연습', '교수법', 1, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('경계선 지능 뜻과 특징, 우리 아이도 해당할까? 선별 체크리스트', '경계선 지능', 1, '2026-11-30T03:42:00+09:00', '[]'::jsonb),
      ('책은 잘 읽는데 내용을 이해하지 못하는 아이, 초등 문해력 어떻게 키울까요?', '읽기', 1, '2026-11-30T03:42:00+09:00', '[]'::jsonb);
  end if;
end;
$$;

-- 확인용
-- select * from public.assistants;
-- select * from public.blog_daily_stats order by stat_date desc;
