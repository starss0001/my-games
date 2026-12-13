-- Supabase SQL Editor에서 setup.sql 실행 후 postgres 역할로 전체 실행합니다.
-- 두 auth.users fixture와 모든 세이브/변경은 마지막 ROLLBACK으로 사라집니다.
-- 개별 문장만 실행하거나 마지막 ROLLBACK을 COMMIT으로 바꾸지 마세요.
-- 실패하면 세션에서 ROLLBACK;을 실행한 뒤 원인을 확인하세요.
-- 실제 로그인/이메일 발송/HTTP 및 두 세션 동시성은 별도 통합 테스트가 필요합니다.
begin;

do $fixtures$
declare
  v_a uuid := pg_catalog.gen_random_uuid();
  v_b uuid := pg_catalog.gen_random_uuid();
begin
  perform pg_catalog.set_config('code_survivor_test.user_a', v_a::text, true);
  perform pg_catalog.set_config('code_survivor_test.user_b', v_b::text, true);

  -- 인증 서버를 호출하지 않는 트랜잭션 전용 fixture입니다. 비밀번호/세션은 없습니다.
  -- 프로젝트에 추가 auth.users 트리거가 있다면 해당 fixture와의 호환성을 검토하세요.
  insert into auth.users (
    id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
    is_anonymous, created_at, updated_at
  ) values
    (v_a, 'authenticated', 'authenticated',
     'code-survivor-sql-' || v_a::text || '@example.invalid',
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
     false, now(), now()),
    (v_b, 'authenticated', 'authenticated',
     'code-survivor-sql-' || v_b::text || '@example.invalid',
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
     false, now(), now());

  if not exists (
    select 1 from pg_catalog.pg_class
    where oid = 'public.game_saves'::regclass and relrowsecurity
  ) then
    raise exception 'FAIL: RLS disabled';
  end if;

  if pg_catalog.has_table_privilege('anon', 'public.game_saves', 'SELECT')
     or pg_catalog.has_any_column_privilege('anon', 'public.game_saves', 'SELECT')
     or pg_catalog.has_function_privilege('anon', 'public.save_game(jsonb,bigint)', 'EXECUTE')
     or pg_catalog.has_function_privilege('service_role', 'public.save_game(jsonb,bigint)', 'EXECUTE')
  then
    raise exception 'FAIL: unexpected anon/service RPC privilege';
  end if;

  if pg_catalog.has_table_privilege('authenticated', 'public.game_saves', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
     or pg_catalog.has_any_column_privilege('authenticated', 'public.game_saves', 'INSERT,UPDATE,REFERENCES')
  then
    raise exception 'FAIL: authenticated has direct write privilege';
  end if;

  if not pg_catalog.has_table_privilege('authenticated', 'public.game_saves', 'SELECT')
     or not pg_catalog.has_function_privilege('authenticated', 'public.save_game(jsonb,bigint)', 'EXECUTE')
  then
    raise exception 'FAIL: authenticated read/RPC permission missing';
  end if;
  raise notice 'PASS: RLS and least-privilege ACL';
end;
$fixtures$;

-- 비로그인: 테이블 읽기와 RPC 실행 모두 권한 오류여야 합니다.
set local role anon;
select pg_catalog.set_config('request.jwt.claim.sub', '', true);
select pg_catalog.set_config('request.jwt.claim.role', 'anon', true);
select pg_catalog.set_config('request.jwt.claims', '{"role":"anon"}', true);
do $anon$
begin
  begin
    perform 1 from public.game_saves;
    raise exception 'FAIL: anon SELECT succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon SELECT rejected';
  end;
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, 0);
    raise exception 'FAIL: anon RPC succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon RPC rejected';
  end;
end;
$anon$;
reset role;

-- 역할만 authenticated이고 사용자 식별자가 없는 요청도 거부합니다.
set local role authenticated;
select pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
select pg_catalog.set_config('request.jwt.claims', '{"role":"authenticated"}', true);
do $missing_identity$
begin
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, 0);
    raise exception 'FAIL: RPC without user succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: missing identity rejected';
  end;
end;
$missing_identity$;
reset role;

-- 사용자 A: 첫 저장은 revision=1, 서버가 updated_at을 부여합니다.
select pg_catalog.set_config('request.jwt.claim.sub', pg_catalog.current_setting('code_survivor_test.user_a'), true);
select pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object(
  'sub', pg_catalog.current_setting('code_survivor_test.user_a'),
  'role', 'authenticated', 'is_anonymous', false
)::text, true);
set local role authenticated;
do $user_a$
declare
  v_save jsonb;
  v_bad jsonb;
  v_message text;
begin
  v_save := public.save_game('{"version":1,"progress":{"level":2,"coin":10}}'::jsonb, 0);
  if (v_save ->> 'revision')::bigint is distinct from 1
     or (v_save -> 'state' -> 'progress' ->> 'coin')::integer is distinct from 10
     or (v_save ->> 'updated_at')::timestamptz is null
  then
    raise exception 'FAIL: A first save envelope incorrect: %', v_save;
  end if;
  raise notice 'PASS: A initial save revision=1';

  -- 첫 저장을 다시 주장하거나 오래된 revision을 쓰면 충돌해야 합니다.
  begin
    perform public.save_game('{"version":1,"progress":{"coin":999}}'::jsonb, 0);
    raise exception 'FAIL: duplicate first save overwrote data';
  exception when sqlstate '40001' then
    get stacked diagnostics v_message = message_text;
    if v_message <> 'save_conflict' then raise exception 'FAIL: unexpected conflict message'; end if;
    raise notice 'PASS: duplicate first save conflict';
  end;

  -- root/version/progress와 128 KiB 제한을 검증합니다.
  foreach v_bad in array array[
    'null'::jsonb, '[]'::jsonb, '{}'::jsonb,
    '{"version":"1","progress":{}}'::jsonb,
    '{"version":2,"progress":{}}'::jsonb,
    '{"version":1,"progress":[]}'::jsonb,
    pg_catalog.jsonb_build_object('version', 1, 'progress',
      pg_catalog.jsonb_build_object('padding', pg_catalog.repeat('x', 131072)))
  ] loop
    begin
      perform public.save_game(v_bad, 1);
      raise exception 'FAIL: invalid/oversize state accepted';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, null);
    raise exception 'FAIL: null revision accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, -1);
    raise exception 'FAIL: negative revision accepted';
  exception when invalid_parameter_value then null;
  end;
  raise notice 'PASS: invalid state/size/revision rejected';

  begin
    insert into public.game_saves(user_id, revision, state)
    values (pg_catalog.current_setting('code_survivor_test.user_b')::uuid, 1,
            '{"version":1,"progress":{}}'::jsonb);
    raise exception 'FAIL: direct INSERT succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: direct INSERT rejected';
  end;
  begin
    update public.game_saves set revision = revision + 1;
    raise exception 'FAIL: direct UPDATE succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: direct UPDATE rejected';
  end;
  begin
    delete from public.game_saves;
    raise exception 'FAIL: direct DELETE succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: direct DELETE rejected';
  end;
end;
$user_a$;
reset role;

-- 사용자 B: A의 저장은 보이지 않고, B의 최초 저장은 독립적으로 생성됩니다.
select pg_catalog.set_config('request.jwt.claim.sub', pg_catalog.current_setting('code_survivor_test.user_b'), true);
select pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object(
  'sub', pg_catalog.current_setting('code_survivor_test.user_b'),
  'role', 'authenticated', 'is_anonymous', false
)::text, true);
set local role authenticated;
do $user_b$
declare
  v_save jsonb;
begin
  if exists (select 1 from public.game_saves) then
    raise exception 'FAIL: B can read A before its own save exists';
  end if;
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, 1);
    raise exception 'FAIL: nonexistent B save updated';
  exception when sqlstate '40001' then null;
  end;
  v_save := public.save_game('{"version":1,"progress":{"coin":200}}'::jsonb, 0);
  if (v_save ->> 'revision')::bigint is distinct from 1 then
    raise exception 'FAIL: B initial revision incorrect';
  end if;
  if (select count(*) from public.game_saves) <> 1
     or exists (select 1 from public.game_saves
                where user_id = pg_catalog.current_setting('code_survivor_test.user_a')::uuid)
  then
    raise exception 'FAIL: B row isolation';
  end if;
  raise notice 'PASS: B independent save and A read isolation';
end;
$user_b$;
reset role;

-- A의 JSON 안에 B의 ID를 넣어도 함수는 auth.uid()의 A 행만 갱신합니다.
select pg_catalog.set_config('request.jwt.claim.sub', pg_catalog.current_setting('code_survivor_test.user_a'), true);
select pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object(
  'sub', pg_catalog.current_setting('code_survivor_test.user_a'),
  'role', 'authenticated', 'is_anonymous', false
)::text, true);
set local role authenticated;
do $isolation_and_stale$
declare
  v_save jsonb;
  v_message text;
begin
  if (select count(*) from public.game_saves) <> 1
     or exists (select 1 from public.game_saves
                where user_id = pg_catalog.current_setting('code_survivor_test.user_b')::uuid)
  then
    raise exception 'FAIL: A can read B';
  end if;
  v_save := public.save_game(pg_catalog.jsonb_build_object(
    'version', 1, 'progress', pg_catalog.jsonb_build_object('coin', 11),
    'user_id', pg_catalog.current_setting('code_survivor_test.user_b')
  ), 1);
  if (v_save ->> 'revision')::bigint is distinct from 2 then
    raise exception 'FAIL: A revision did not increment';
  end if;
  begin
    perform public.save_game('{"version":1,"progress":{"coin":999}}'::jsonb, 1);
    raise exception 'FAIL: stale revision succeeded';
  exception when sqlstate '40001' then
    get stacked diagnostics v_message = message_text;
    if v_message <> 'save_conflict' then raise exception 'FAIL: unexpected conflict message'; end if;
  end;
  if not exists (select 1 from public.game_saves
                 where revision = 2 and state -> 'progress' ->> 'coin' = '11')
  then
    raise exception 'FAIL: conflict changed persisted A data';
  end if;
  raise notice 'PASS: A/B read isolation, auth-derived owner, stale save conflict';
end;
$isolation_and_stale$;
reset role;

-- 익명 로그인 JWT는 authenticated 역할이지만 읽기와 RPC를 허용하지 않습니다.
select pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object(
  'sub', pg_catalog.current_setting('code_survivor_test.user_a'),
  'role', 'authenticated', 'is_anonymous', true
)::text, true);
set local role authenticated;
do $anonymous_jwt$
begin
  if exists (select 1 from public.game_saves) then
    raise exception 'FAIL: anonymous JWT can read save';
  end if;
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, 2);
    raise exception 'FAIL: anonymous JWT can save';
  exception when insufficient_privilege then
    raise notice 'PASS: anonymous sign-in JWT rejected';
  end;
end;
$anonymous_jwt$;
reset role;

-- JWT 플래그가 거짓이어도 실제 auth.users가 익명 계정이면 쓰기를 거부합니다.
update auth.users set is_anonymous = true
where id = pg_catalog.current_setting('code_survivor_test.user_a')::uuid;
select pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object(
  'sub', pg_catalog.current_setting('code_survivor_test.user_a'),
  'role', 'authenticated', 'is_anonymous', false
)::text, true);
set local role authenticated;
do $anonymous_account$
begin
  begin
    perform public.save_game('{"version":1,"progress":{}}'::jsonb, 2);
    raise exception 'FAIL: actual anonymous account can save';
  exception when insufficient_privilege then
    raise notice 'PASS: actual anonymous auth.users account rejected';
  end;
end;
$anonymous_account$;
reset role;

-- 관리자 관점에서 B의 원본이 보존되었고 추가 사용자 행이 없는지 확인합니다.
do $final_checks$
begin
  if not exists (
    select 1 from public.game_saves
    where user_id = pg_catalog.current_setting('code_survivor_test.user_b')::uuid
      and revision = 1 and state -> 'progress' ->> 'coin' = '200'
  ) then
    raise exception 'FAIL: A changed B save';
  end if;
  if (select count(*) from public.game_saves
      where user_id in (pg_catalog.current_setting('code_survivor_test.user_a')::uuid,
                        pg_catalog.current_setting('code_survivor_test.user_b')::uuid)) <> 2
  then
    raise exception 'FAIL: fixture save count incorrect';
  end if;
  raise notice 'PASS: all SQL security smoke checks; rolling back fixtures now';
end;
$final_checks$;

rollback;
