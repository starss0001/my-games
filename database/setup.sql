-- Code Survivor: Supabase SQL Editor에서 postgres 역할로 전체 실행합니다.
-- 기존 game_saves 행을 지우거나 변환하지 않습니다. 동일 스키마에서 재실행 가능합니다.
-- 예상하지 못한 기존 정책이 있으면 중단하므로, 해당 정책을 먼저 직접 검토하세요.
begin;

create table if not exists public.game_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint game_saves_revision_positive check (revision > 0),
  constraint game_saves_state_envelope check (
    pg_catalog.jsonb_typeof(state) = 'object'
    and (state -> 'version') is not distinct from '1'::jsonb
    and pg_catalog.jsonb_typeof(state -> 'progress') is not distinct from 'object'
    and pg_catalog.octet_length(pg_catalog.convert_to(state::text, 'UTF8')) <= 131072
  )
);

-- 다른 permissive 정책이 OR로 합쳐져 계정 격리를 무력화하지 않도록 중단합니다.
-- 프로젝트의 다른 정책을 임의로 삭제하지 않습니다.
do $policy_guard$
begin
  if exists (
    select 1
    from pg_catalog.pg_policy as p
    where p.polrelid = 'public.game_saves'::regclass
      and p.polname <> 'game_saves_select_own'
  ) then
    raise exception 'Unexpected policy on public.game_saves; review it before rerunning setup.sql';
  end if;
end;
$policy_guard$;

alter table public.game_saves enable row level security;

-- 테이블 ACL뿐 아니라 예전에 부여된 열 단위 쓰기 권한도 회수합니다.
-- service_role도 이 앱에서는 사용하지 않습니다. 관리자는 SQL Editor로 점검합니다.
revoke all privileges on table public.game_saves from public, anon, authenticated, service_role;
revoke all privileges (user_id, revision, state, updated_at)
  on table public.game_saves from public, anon, authenticated, service_role;
grant usage on schema public to authenticated;
grant select on table public.game_saves to authenticated;

drop policy if exists game_saves_select_own on public.game_saves;
create policy game_saves_select_own
  on public.game_saves
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  );

-- Realtime은 필요하지 않습니다. 이 테이블을 publication에 추가하지 마세요.
-- 기존에 supabase_realtime에 명시적으로 등록했다면 이 테이블만 구독 대상에서 뺍니다.
-- FOR ALL TABLES publication은 이 앱이 전역 설정을 변경하지 않고 중단합니다.
do $realtime_guard$
begin
  if exists (
    select 1 from pg_catalog.pg_publication
    where pubname = 'supabase_realtime' and puballtables
  ) then
    raise exception 'supabase_realtime publishes all tables; review publication configuration first';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_publication as p
    join pg_catalog.pg_publication_rel as pr on pr.prpubid = p.oid
    where p.pubname = 'supabase_realtime'
      and pr.prrelid = 'public.game_saves'::regclass
  ) then
    execute 'alter publication supabase_realtime drop table public.game_saves';
  end if;
end;
$realtime_guard$;

-- 쓰기 진입점은 이 함수 하나입니다. user_id를 인자로 받지 않습니다.
-- 최초 저장: expected_revision=0 -> revision=1.
-- 다음 저장: 방금 읽은 revision을 전달 -> revision+1.
create or replace function public.save_game(
  p_state jsonb,
  p_expected_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $save_game$
declare
  v_user_id uuid := auth.uid();
  v_claims jsonb := auth.jwt();
  v_saved public.game_saves%rowtype;
begin
  -- anon 역할은 EXECUTE ACL에서 막고, 여기서도 JWT/실제 계정을 확인합니다.
  -- Supabase의 anonymous sign-in은 authenticated 역할이므로 별도로 거부합니다.
  if v_user_id is null
     or (v_claims ->> 'role') is distinct from 'authenticated'
     or coalesce(v_claims ->> 'is_anonymous', 'false') = 'true'
  then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  if not exists (
    select 1 from auth.users as u
    where u.id = v_user_id and u.is_anonymous is not true
  ) then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  if p_expected_revision is null
     or p_expected_revision < 0
     or p_expected_revision = 9223372036854775807
  then
    raise exception using errcode = '22023', message = 'invalid_expected_revision';
  end if;

  if pg_catalog.jsonb_typeof(p_state) is distinct from 'object'
     or (p_state -> 'version') is distinct from '1'::jsonb
     or pg_catalog.jsonb_typeof(p_state -> 'progress') is distinct from 'object'
  then
    raise exception using errcode = '22023', message = 'invalid_save_state';
  end if;

  -- 압축 여부와 무관하게 JSONB의 정규화된 UTF-8 JSON 표현을 제한합니다.
  if pg_catalog.octet_length(pg_catalog.convert_to(p_state::text, 'UTF8')) > 131072 then
    raise exception using errcode = '22023', message = 'save_state_too_large';
  end if;

  -- 사용자 단위 트랜잭션 잠금: 아직 행이 없는 첫 저장도 직렬화합니다.
  -- 해시 충돌은 서로 다른 계정의 일시적인 대기만 만들고 데이터를 섞지 않습니다.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 73410791)
  );

  if p_expected_revision = 0 then
    -- ON CONFLICT DO NOTHING: 동시 최초 저장/관리자 삽입도 기존 행을 덮어쓰지 않습니다.
    insert into public.game_saves as gs (user_id, revision, state, updated_at)
    values (v_user_id, 1, p_state, pg_catalog.clock_timestamp())
    on conflict (user_id) do nothing
    returning gs.* into v_saved;
  else
    -- CAS 조건은 잠금 이외의 쓰기 경로가 있더라도 오래된 revision을 거부합니다.
    update public.game_saves as gs
    set revision = gs.revision + 1,
        state = p_state,
        updated_at = pg_catalog.clock_timestamp()
    where gs.user_id = v_user_id
      and gs.revision = p_expected_revision
    returning gs.* into v_saved;
  end if;

  if not found then
    raise exception using errcode = '40001', message = 'save_conflict';
  end if;

  return pg_catalog.jsonb_build_object(
    'revision', v_saved.revision,
    'state', v_saved.state,
    'updated_at', v_saved.updated_at
  );
end;
$save_game$;

-- CREATE OR REPLACE는 기존 소유자/권한을 보존하므로 명시적으로 다시 고정합니다.
alter function public.save_game(jsonb, bigint) owner to postgres;
revoke all privileges on function public.save_game(jsonb, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.save_game(jsonb, bigint) to authenticated;

comment on table public.game_saves is
  'One versioned client-authoritative save per Supabase Auth account; read through RLS, write only through save_game.';
comment on function public.save_game(jsonb, bigint) is
  'Authenticated permanent users only; optimistic revision check; SQLSTATE 40001/save_conflict; UTF-8 JSON <= 128 KiB. Not an anti-cheat system.';

notify pgrst, 'reload schema';
commit;
