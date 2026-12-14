-- ============================================================
--  AI 비서실 · 1F 카페 / 8F 스카이라운지 / 층별 대화방 표
--  8층 빌딩 개편 (2026-12-13)
-- ------------------------------------------------------------
--  사용법
--   1. Supabase 프로젝트 → SQL Editor
--   2. 이 파일 전체를 붙여 넣고 실행 (한 번이면 됩니다)
--   3. 이미 표가 있으면 건너뜁니다 (create table if not exists)
--
--  보안 원칙
--   · cafe_guestbook          : 누구나 읽기/쓰기 (공개 방명록)
--   · cafe_material_requests  : anon 은 INSERT(제출)만, 열람·관리는 로그인한 대표님만
--   · cafe_meeting_requests   : anon 은 INSERT(예약)만, 열람·관리는 로그인한 대표님만
--   · library_items           : 누구나 읽기, 올리기·수정·삭제는 로그인한 대표님만
--   · room_messages           : 로그인한 대표님만 (3F/4F/5F/6F 대화·회의록)
--   · service_role(비밀) 키는 절대 웹 코드에 넣지 마세요.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. 1F 카페 방명록 (공개)
-- ------------------------------------------------------------
create table if not exists public.cafe_guestbook (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 24),
  message text not null check (char_length(message) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists cafe_guestbook_created_idx on public.cafe_guestbook (created_at desc);

-- ------------------------------------------------------------
-- 2. 1F 카페 자료신청방 (anon: 제출만 · 열람/관리: 대표님)
-- ------------------------------------------------------------
create table if not exists public.cafe_material_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  child_age text check (char_length(child_age) <= 30),
  child_note text check (char_length(child_note) <= 200),
  topic text not null check (char_length(topic) between 1 and 120),
  detail text check (char_length(detail) <= 1200),
  contact text check (char_length(contact) <= 80),
  status text not null default '대기'
    check (status in ('대기', '제작 중', '완료')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cafe_material_status_idx on public.cafe_material_requests (status, created_at desc);

-- ------------------------------------------------------------
-- 3. 7F 대표실 만남 예약 (anon: 예약만 · 열람/관리: 대표님)
-- ------------------------------------------------------------
create table if not exists public.cafe_meeting_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  contact text check (char_length(contact) <= 80),
  meet_at text not null check (char_length(meet_at) between 4 and 40),
  agenda text check (char_length(agenda) <= 1000),
  status text not null default '대기'
    check (status in ('대기', '확정', '완료', '취소')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cafe_meeting_status_idx on public.cafe_meeting_requests (status, meet_at);

-- ------------------------------------------------------------
-- 4. 8F 스카이라운지 자료실 (공개 읽기 · 대표님 쓰기)
-- ------------------------------------------------------------
create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  subtitle text check (char_length(subtitle) <= 80),
  description text check (char_length(description) <= 1200),
  kind text check (char_length(kind) <= 40),
  link_url text not null check (char_length(link_url) between 4 and 500),
  cover_url text check (char_length(cover_url) <= 500),
  emoji text check (char_length(emoji) <= 8),
  tags text check (char_length(tags) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists library_created_idx on public.library_items (created_at desc);

-- ------------------------------------------------------------
-- 5. 층별 대화방 · 6F 회의실 기록 (대표님 + 브리지)
-- ------------------------------------------------------------
create table if not exists public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room text not null check (room in ('3f', '4f', '5f', '6f', '7f')),
  speaker text not null default '쌤작업실' check (char_length(speaker) <= 40),
  role text check (char_length(role) <= 30),
  kind text not null default 'message'
    check (kind in ('message', 'question', 'answer', 'adopt', 'assignment', 'worklog')),
  content text not null check (char_length(content) between 1 and 4000),
  session_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists room_messages_room_idx on public.room_messages (room, created_at);

-- ------------------------------------------------------------
-- 6. updated_at 자동 갱신
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cafe_material_touch on public.cafe_material_requests;
create trigger cafe_material_touch before update on public.cafe_material_requests
  for each row execute function public.touch_updated_at();

drop trigger if exists cafe_meeting_touch on public.cafe_meeting_requests;
create trigger cafe_meeting_touch before update on public.cafe_meeting_requests
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 7. RLS — 공개 층은 읽기/제출, 개인 정보는 대표님만
-- ------------------------------------------------------------
alter table public.cafe_guestbook enable row level security;
alter table public.cafe_material_requests enable row level security;
alter table public.cafe_meeting_requests enable row level security;
alter table public.library_items enable row level security;
alter table public.room_messages enable row level security;

-- 방명록: 누구나 읽고 쓸 수 있음 (수정·삭제는 대표님만)
drop policy if exists "guestbook_read_all" on public.cafe_guestbook;
create policy "guestbook_read_all" on public.cafe_guestbook
  for select to anon, authenticated using (true);

drop policy if exists "guestbook_insert_all" on public.cafe_guestbook;
create policy "guestbook_insert_all" on public.cafe_guestbook
  for insert to anon, authenticated with check (
    char_length(name) between 1 and 24 and char_length(message) between 1 and 200
  );

drop policy if exists "guestbook_manage_owner" on public.cafe_guestbook;
create policy "guestbook_manage_owner" on public.cafe_guestbook
  for all to authenticated using (true) with check (true);

-- 자료신청: anon 은 제출만! (열람·수정·삭제는 인증된 대표님만)
drop policy if exists "material_insert_anon" on public.cafe_material_requests;
create policy "material_insert_anon" on public.cafe_material_requests
  for insert to anon with check (
    char_length(name) between 1 and 30
    and char_length(topic) between 1 and 120
    and status = '대기'
  );

drop policy if exists "material_read_owner" on public.cafe_material_requests;
create policy "material_read_owner" on public.cafe_material_requests
  for select to authenticated using (true);

drop policy if exists "material_update_owner" on public.cafe_material_requests;
create policy "material_update_owner" on public.cafe_material_requests
  for update to authenticated using (true) with check (true);

drop policy if exists "material_delete_owner" on public.cafe_material_requests;
create policy "material_delete_owner" on public.cafe_material_requests
  for delete to authenticated using (true);

revoke all on table public.cafe_material_requests from anon;
grant insert on table public.cafe_material_requests to anon;
grant select, insert, update, delete on table public.cafe_material_requests to authenticated;

-- 만남 예약: anon 은 예약(INSERT)만!
drop policy if exists "meeting_insert_anon" on public.cafe_meeting_requests;
create policy "meeting_insert_anon" on public.cafe_meeting_requests
  for insert to anon with check (
    char_length(name) between 1 and 30
    and char_length(meet_at) between 4 and 40
    and status = '대기'
  );

drop policy if exists "meeting_read_owner" on public.cafe_meeting_requests;
create policy "meeting_read_owner" on public.cafe_meeting_requests
  for select to authenticated using (true);

drop policy if exists "meeting_update_owner" on public.cafe_meeting_requests;
create policy "meeting_update_owner" on public.cafe_meeting_requests
  for update to authenticated using (true) with check (true);

drop policy if exists "meeting_delete_owner" on public.cafe_meeting_requests;
create policy "meeting_delete_owner" on public.cafe_meeting_requests
  for delete to authenticated using (true);

revoke all on table public.cafe_meeting_requests from anon;
grant insert on table public.cafe_meeting_requests to anon;
grant select, insert, update, delete on table public.cafe_meeting_requests to authenticated;

-- 자료실: 누구나 읽기, 올리기·수정·삭제는 대표님만
drop policy if exists "library_read_all" on public.library_items;
create policy "library_read_all" on public.library_items
  for select to anon, authenticated using (true);

drop policy if exists "library_manage_owner" on public.library_items;
create policy "library_manage_owner" on public.library_items
  for all to authenticated using (true) with check (true);

revoke all on table public.library_items from anon;
grant select on table public.library_items to anon;
grant select, insert, update, delete on table public.library_items to authenticated;

-- 대화방: 로그인한 대표님만 (브리지는 대표님 계정으로 로그인해 사용)
drop policy if exists "room_owner_all" on public.room_messages;
create policy "room_owner_all" on public.room_messages
  for all to authenticated using (true) with check (true);

revoke all on table public.room_messages from anon;
grant select, insert, update, delete on table public.room_messages to authenticated;

-- 공개 표의 기본 권한
grant select on table public.cafe_guestbook to anon, authenticated;
grant insert on table public.cafe_guestbook to anon, authenticated;

-- 피클 비서(service_role) 전체 권한
grant all on table public.cafe_guestbook, public.cafe_material_requests, public.cafe_meeting_requests, public.library_items, public.room_messages to service_role;

-- ------------------------------------------------------------
-- 8. 실시간(Realtime) 발행 — 대화방·자료신청 상태
-- ------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['cafe_guestbook', 'cafe_material_requests', 'cafe_meeting_requests', 'library_items', 'room_messages']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ------------------------------------------------------------
-- 9. 확인용
-- ------------------------------------------------------------
-- select * from public.cafe_guestbook order by created_at desc limit 20;
-- select * from public.cafe_material_requests order by created_at desc limit 20;
-- select * from public.cafe_meeting_requests order by meet_at limit 20;
-- select * from public.library_items order by created_at desc limit 20;
-- select * from public.room_messages where room = '6f' order by created_at limit 50;
