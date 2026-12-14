# Code Survivor — 계정별 클라우드 세이브

Three.js 브라우저 게임을 GitHub Pages에서 제공하고, Supabase의 이메일·비밀번호 인증과 PostgreSQL에 계정별 진행 상태를 저장합니다. GitHub Pages는 정적 파일을 제공하고, 로그인과 계정 저장은 Supabase가 처리합니다. 로그인하지 않아도 게스트 닉네임으로 플레이할 수 있지만 게스트 진행은 저장되지 않습니다.

**실제 Supabase 프로젝트 URL·공개 키는 아직 설정되지 않았습니다. GitHub Pages 배포와 실제 호스팅 환경의 로그인·저장 검증도 아직 완료되지 않았습니다.** 아래 설정과 배포 후 점검을 진행해야 합니다. 로컬 PostgreSQL 16의 Supabase 인증 함수·역할 모형에서는 설치 재실행과 SQL 보안 스모크 테스트가 통과했고, 롤백 후 fixture가 남지 않는 것을 확인했습니다. 실제 Supabase SQL Editor에서는 아직 검증하지 않았습니다.

## 1. Supabase 프로젝트 만들기

1. [Supabase Dashboard](https://supabase.com/dashboard)에서 새 프로젝트를 만듭니다. 조직, 프로젝트 이름, 데이터베이스 비밀번호와 리전을 정하고 준비가 끝날 때까지 기다립니다.
2. 비밀번호는 안전한 비밀번호 관리 도구에 보관합니다. 데이터베이스 비밀번호를 게임 코드에 넣지 않습니다.
3. 프로젝트의 Connect 또는 **Settings → API Keys**에서 **Project URL**과 **Publishable key**를 확인합니다. 대시보드 메뉴 이름은 변경될 수 있습니다.
4. **Authentication → Sign In / Providers → Email**에서 이메일·비밀번호 가입을 활성화합니다. **Confirm email**을 켜고, 이 게임에서 쓰지 않는 Anonymous Sign-Ins는 끕니다.

이메일 확인을 켜면 가입 직후에는 로그인 세션이 없을 수 있습니다. 받은 메일에서 확인을 끝낸 다음 로그인합니다. 인증 메일이 오지 않으면 스팸함, 이메일 발송 로그와 발송 제한을 확인하세요. 기본 메일 발송 서비스는 수신자·발송량 제한이 있으므로, 일반 사용자에게 공개하기 전 **Authentication → Email / SMTP**에서 사용자 지정 SMTP와 발신 도메인 설정이 필요할 수 있습니다. 발송을 위해 이메일 확인을 끄는 방식은 권장하지 않습니다.

## 2. 테이블과 저장 RPC 설치하기

Supabase의 **SQL Editor**에서 [database/setup.sql](database/setup.sql) 전체를 붙여 넣고, 관리자 `postgres` 역할로 실행합니다. `public` 스키마가 Data API의 Exposed schemas에 포함되어 있어야 합니다. 새 프로젝트의 기본 구성이면 보통 포함되어 있습니다.

설치되는 테이블은 다음과 같습니다.

| 열 | 형식 | 역할 |
| --- | --- | --- |
| `user_id` | `uuid`, 기본 키 | `auth.users(id)` 참조. 인증 사용자를 삭제하면 해당 세이브도 삭제 |
| `revision` | `bigint`, NOT NULL | 저장할 때마다 증가하는 버전 |
| `state` | `jsonb`, NOT NULL | 버전이 있는 게임 상태 |
| `updated_at` | `timestamptz`, 기본값 `now()` | 서버 저장 시각 |

`setup.sql`은 기존 세이브 행을 삭제하거나 덮어쓰지 않습니다. 같은 구조에서 재실행하면 함수, 이 프로젝트가 관리하는 읽기 정책과 권한을 다시 설정합니다. 기존에 구조가 다른 `game_saves`가 있다면 먼저 별도 백업과 마이그레이션 검토가 필요합니다. `CREATE TABLE IF NOT EXISTS`는 기존 열이나 데이터를 자동으로 변환하지 않습니다.

다른 이름의 기존 RLS 정책이 있으면 안전을 위해 설치가 중단됩니다. 해당 정책이 계정 격리를 깨는지 직접 검토하세요. 설치 SQL은 다른 정책을 임의로 삭제하지 않습니다. 이 앱은 Realtime이 필요 없으며, 테이블이 `supabase_realtime`에 개별 등록되어 있으면 그 등록만 해제합니다. 전체 테이블을 발행하는 publication이면 설치를 중단하고 관리자 검토를 요구합니다. 프로젝트의 다른 테이블 권한이나 전역 기본 권한은 변경하지 않습니다.

설치가 끝나면 [database/security-test.sql](database/security-test.sql) 전체를 SQL Editor에서 `postgres` 역할로 실행합니다. 이 파일은 두 개의 임시 인증 사용자와 세이브를 한 트랜잭션에서 만들고, 마지막 `ROLLBACK`으로 모두 취소합니다. 실제 이메일을 보내거나 사용자 세션을 만들지 않습니다. `auth.users`에 별도 트리거를 추가한 프로젝트라면 fixture 삽입과 호환되는지 확인하세요.

다음 항목을 검사하며, 실패하면 예외가 발생합니다.

- 비로그인 `anon`의 테이블 읽기와 RPC 실행 거부.
- 인증 식별자 없는 요청과 Supabase 익명 로그인 계정의 저장 거부.
- 사용자 A/B의 읽기 격리, JSON에 다른 사용자 ID를 넣어도 본인 행만 저장.
- 최초 저장, revision 증가, 중복 최초 저장과 오래된 revision의 `40001 / save_conflict`.
- 잘못된 상태 구조와 크기 초과 거부, 클라이언트 직접 INSERT·UPDATE·DELETE 거부.

**테스트 파일을 일부만 실행하거나 `ROLLBACK`을 `COMMIT`으로 바꾸지 마세요.** 중간 실패로 트랜잭션이 열린 상태라면 같은 세션에서 `ROLLBACK;`을 실행합니다. 마지막 성공 NOTICE와 롤백 완료를 확인하세요. 이 테스트는 SQL 권한과 저장 동작의 스모크 테스트입니다. 실제 이메일 인증, HTTP API 연결, 두 브라우저의 동시 요청은 별도로 확인해야 합니다.

## 3. `config.js`에 공개 연결값 넣기

루트의 `config.js`를 다음 계약에 맞게 채웁니다. 예시 값을 실제 프로젝트 값으로 바꾸세요.

```js
window.CODE_SURVIVOR_CONFIG = {
  supabaseUrl: 'https://YOUR_PROJECT_REF.supabase.co',
  supabasePublishableKey: 'sb_publishable_YOUR_PUBLIC_KEY',
  autosaveSeconds: 15
};
```

`config.js`는 연결을 사용하는 게임 스크립트보다 먼저 로드되어야 합니다. `autosaveSeconds`는 자동 저장 주기이며 기본 예시는 15초입니다. 저장 완료 표시는 서버 응답을 받은 경우에만 믿을 수 있습니다.

**브라우저와 GitHub에는 `sb_publishable_...` 공개 키만 넣으세요.** 공개 키는 사용자별 로그인 토큰을 대신하지 않습니다. 각 계정의 접근은 인증 세션과 RLS로 제한합니다. `sb_secret_...`, 레거시 `service_role` 키, 데이터베이스 비밀번호, JWT 서명 비밀은 절대로 `config.js`, HTML, 공개 저장소에 넣지 않습니다. 공개 정적 파일에는 비밀을 숨길 수 없습니다. 비밀 키를 잘못 커밋했다면 파일 삭제만으로 끝내지 말고 해당 키를 폐기·교체해야 합니다.

## 4. Auth의 Site URL과 허용 리디렉션 설정하기

GitHub 사용자 이름이 `USER`, 저장소 이름이 `REPO`인 프로젝트 Pages라면 실제 게임 주소는 다음과 같습니다.

```text
https://USER.github.io/REPO/
```

Supabase **Authentication → URL Configuration**에서 다음 값을 설정합니다.

| 항목 | 예시 |
| --- | --- |
| Site URL | `https://USER.github.io/REPO/` |
| Redirect URLs | `https://USER.github.io/REPO/` |
| `index.html`로도 직접 접속할 때 추가 허용 | `https://USER.github.io/REPO/index.html` |

`USER`, `REPO`를 실제 값으로 바꾸고, 저장소 경로와 마지막 `/`를 빠뜨리지 마세요. `https://USER.github.io/`만 넣으면 이메일 확인 후 다른 위치로 돌아갈 수 있습니다. 코드에서 지정하는 이메일 확인 리디렉션 주소도 허용 목록과 일치해야 합니다. 운영 주소는 넓은 와일드카드보다 정확한 경로를 사용합니다. 로컬에서 인증을 시험한다면 실제로 사용하는 `http://localhost:포트/` 주소만 추가하고, 운영 Site URL은 Pages 주소로 유지합니다.

사용자 사이트 저장소 `USER.github.io`이거나 사용자 지정 도메인을 쓰면 실제 게임 주소에 맞춰 두 항목을 바꾸세요. 이 구성은 정적 게임 진입점으로 돌아옵니다. 별도 서버의 `/auth/callback` 경로를 전제로 설정하지 않습니다.

## 5. GitHub에 업로드하고 Pages 켜기

저장소 루트에 파일 구조를 유지해서 업로드합니다.

```text
index.html
config.js
cloud-account.js
progress.js
game.js
account-ui.js
.nojekyll
vendor/                 # 폴더가 제공된 경우 내용과 하위 구조 전체
기타 게임이 참조하는 리소스 폴더
```

`.nojekyll`은 내용 없는 파일로 만듭니다. `vendor/`에 Three.js, Supabase 클라이언트 등 로컬 의존성이 들어 있다면 **폴더 전체를 함께 업로드**해야 합니다. HTML이 참조하는 경로를 임의로 바꾸거나 파일 일부만 올리지 마세요. 이 앱에는 빌드 서버가 필요하지 않습니다. 데이터베이스 SQL과 README는 배포 실행에는 필요 없지만 저장소에 함께 보관할 수 있습니다.

GitHub 저장소의 **Settings → Pages**에서 다음과 같이 설정합니다.

1. Source를 **Deploy from a branch**로 선택합니다.
2. Branch를 **main**, 폴더를 **/ (root)**로 선택하고 저장합니다.
3. 배포 작업이 끝난 뒤 Pages에 표시된 HTTPS 주소를 엽니다. 주소를 확인하고 Supabase Site URL도 같은 주소인지 다시 확인합니다.

`file://`로 HTML을 더블클릭하는 대신 Pages나 로컬 HTTP 서버에서 실행하세요. 예를 들어 프로젝트 폴더에서 `python3 -m http.server 8000`을 실행하면 `http://localhost:8000/`로 열 수 있습니다. 로컬 테스트의 인증 리디렉션도 Supabase 허용 목록에 추가해야 합니다.

## 무엇이 저장되고 무엇이 새로 시작되는가

계정별로 현재 레벨 `lv`와 `xp`, `coin`, `pts`, `sx`, `wl`, `inv`, `pots`, `bn`, `ab`, `pr`, `ax`, `rl`, `cps`, `regionKills`, `bossCooldowns`를 진행 상태에 저장합니다. 저장 JSON에서는 `cps`를 체크포인트 ID 배열 `checkpoints`로, `bossCooldowns`를 만료 시각 `cooldownUntil`로 변환합니다. 위치도 저장하며, 재접속할 때 허용 범위를 검증하고 잘못된 값이면 안전한 스폰 위치로 돌아갑니다. 친구 목록과 설정도 해당 계정의 세이브에 포함됩니다. 친구 목록은 계정별 데이터이며, 다른 사용자와 실시간 동기화되는 소셜 서버를 뜻하지 않습니다.

현재 살아 있는 몹, 보스의 남은 HP와 날아가는 탄환 등 전투 중의 일시적인 상태는 재접속하면 초기화됩니다. 보스 쿨다운은 남은 시간을 멈춰 두는 방식이 아니라 시각 기준의 만료 시간으로 처리합니다. 게임을 닫아 둔 동안에도 시간이 지나면 만료됩니다.

게임 진행의 기준 저장소는 **Supabase PostgreSQL**입니다. GitHub 저장소나 GitHub Pages에 플레이어 세이브가 기록되지 않습니다. 브라우저의 `localStorage` 같은 저장소는 로그인 세션 유지에 사용될 수 있지만, 다른 기기에서 불러오는 계정 세이브의 원본은 아닙니다. 브라우저 저장소를 지워도 서버 저장이 완료된 진행은 같은 계정으로 로그인해 불러옵니다.

자동 로그인은 브라우저에 유효한 인증 세션이 남아 있을 때만 가능합니다. 시크릿/비공개 창 종료, 브라우저 데이터 삭제, 로그아웃, 세션 만료·철회 또는 다른 기기 사용 시 다시 로그인해야 합니다. 공용 기기에서는 사용 후 로그아웃하세요. 게스트는 메인 화면에서 1~12자 닉네임을 입력해 시작하며, 레벨·아이템·코인·설정·친구 목록을 서버나 브라우저에 저장하지 않습니다.

## 저장 API와 충돌 처리

읽기는 로그인 후 `public.game_saves`에서 합니다. RLS는 `auth.uid() = user_id`인 본인 행만 허용하며, Supabase 익명 로그인 JWT도 제외합니다. 직접 INSERT·UPDATE·DELETE 권한은 없습니다. 저장은 다음 RPC 하나로만 요청합니다.

```js
const { data, error } = await supabase.rpc('save_game', {
  p_state: {
    version: 1,
    progress: { /* 검증된 게임 진행 상태 */ }
    // 위치, 계정별 친구 목록/설정 등 클라이언트의 나머지 상태
  },
  p_expected_revision: lastLoadedRevision // 서버에 행이 없을 때만 0
});
```

정상 응답은 `{ revision, state, updated_at }`입니다. 최초 저장은 `0 → 1`이며 이후 성공할 때마다 revision이 하나씩 증가합니다. 함수는 사용자 ID를 인자로 받지 않고 `auth.uid()`에서 결정합니다. `SECURITY DEFINER`와 빈 `search_path`를 사용하고, 함수 실행 권한은 앱 역할 중 `authenticated`에만 줍니다. 함수 안에서도 로그인 여부와 실제 익명 계정 여부를 검증합니다.

같은 계정의 저장은 사용자별 트랜잭션 잠금과 revision 비교로 보호합니다. 첫 행을 동시에 만드는 요청도 기존 행을 덮어쓰지 않습니다. 다른 탭·기기에서 먼저 저장했다면 SQLSTATE `40001`, 메시지 `save_conflict`가 반환됩니다. 앱은 플레이와 저장을 멈추고 최신 서버 데이터를 다시 불러오도록 안내합니다. 오래된 게임 상태에 새 revision만 붙여 강제로 재전송하지 않습니다.

네트워크 오류 후에는 서버에서 저장이 완료됐는지 확실하지 않을 수 있습니다. 재시도는 기존 revision으로만 요청합니다. 앞선 저장이 이미 완료됐다면 충돌로 차단하고, 사용자가 최신 서버 데이터를 다시 불러오게 합니다. 다시 불러오면 아직 서버에 저장되지 않은 로컬 진행은 사라질 수 있으므로 저장 상태를 확인하세요.

상태는 JSON 객체여야 하며 숫자 `version: 1`과 객체형 `progress`가 필수입니다. 서버는 JSONB를 정규화한 UTF-8 JSON 표현을 **128 KiB 이하**로 제한합니다. 공백과 다국어 문자의 바이트 수 때문에 브라우저에서 잰 원본 문자열 길이와 다를 수 있습니다. 게임을 초기화해 저장할 때도 이미 있는 행의 최신 revision을 사용하며, `0`으로 되돌리지 않습니다.

게임 판정과 보상 값은 브라우저가 계산합니다. SQL의 계정 격리·형식 검사·충돌 방지는 저장 접근을 보호하지만, 경험치·코인 조작을 막는 안티치트는 아닙니다. 다른 플레이어와 같은 몹이나 보스 HP를 공유하는 실시간 게임 서버도 포함되어 있지 않습니다.

## 개발 테스트

기본 계정 모듈 단위 테스트 10개와 Chromium 브라우저 점검을 통과했습니다. 브라우저 점검은 테스트 안에서만 Supabase SDK를 모형으로 대체합니다. 실제 게임 렌더링, 로그인 화면, 자동 복원, 계정 분리와 모바일 로그인 배치를 검사하며, 실제 Supabase 인증·메일 발송·GitHub Pages 연결 검증을 대신하지 않습니다. 배포 코드에는 모형 SDK가 들어가지 않습니다.

테스트를 재실행하려면 Node.js 22 이상에서 다음 명령을 사용합니다. 게임 배포에는 Node.js나 npm 설치가 필요하지 않습니다.

```sh
npm ci
npm test
npx playwright install chromium
# 별도 터미널에서 게임 폴더를 제공
npm run serve
# 서버가 열린 상태에서 실행
npm run test:browser
```

브라우저 테스트 기본 주소는 `http://127.0.0.1:8765`입니다. 데이터베이스 검사는 앞서 설명한 `database/security-test.sql`로 별도 실행합니다.

## 배포 후 직접 확인할 항목

1. 새 계정으로 가입하고 이메일 확인 후 로그인합니다. SMTP와 리디렉션이 실제 Pages 주소에서 작동하는지 봅니다.
2. 레벨·경험치·코인 또는 인벤토리를 바꾸고 저장 완료를 확인합니다. 새로고침과 로그아웃/재로그인 뒤 같은 상태가 복원되는지 봅니다.
3. 다른 브라우저나 기기에서 같은 계정으로 로그인해 서버 진행을 불러옵니다. 다른 계정으로는 이 진행과 친구 목록·설정이 보이지 않아야 합니다.
4. 같은 계정을 두 탭에서 열고 한 탭을 저장한 뒤, 오래된 상태의 탭에서 저장해 충돌 처리를 확인합니다. 충돌 후 최신 진행이 무단으로 덮어써지지 않아야 합니다.
5. 재접속 후 전투 중 몹·보스 HP·탄환 초기화, 위치 복원/안전 스폰과 보스 쿨다운 만료를 확인합니다.
6. 개발자 도구에서 JS/리소스 404, Supabase 인증 오류와 저장 권한 오류가 없는지 확인합니다. 저장 중 바로 창을 닫는 행동은 마지막 요청 완료를 보장하지 않으므로, 중요한 진행 후 저장 완료를 확인합니다.

## 데이터 보관과 수동 백업

세이브 보관 기간과 서비스 가용성은 사용 중인 Supabase 프로젝트의 운영 상태와 요금제·제공자 정책에 따릅니다. 프로젝트 중지·삭제, 인증 사용자 삭제 또는 관리자 데이터 변경으로 세이브를 잃을 수 있습니다. 영구 보관을 보장하는 별도 백업 서비스는 이 코드에 포함되어 있지 않습니다.

운영자는 정기적으로 Supabase의 테이블 내보내기나 PostgreSQL 백업 도구를 이용해 `game_saves`와 복원에 필요한 인증 사용자 매핑을 별도로 백업하세요. `game_saves`만 백업하면 다른 프로젝트의 새 사용자 UUID에 자동으로 연결되지 않습니다. 백업에는 계정 UUID와 게임 정보가 있으므로 공개 GitHub 저장소에 올리지 말고 접근을 제한해야 합니다. 운영 데이터에 적용하기 전 별도 환경에서 복원을 시험하세요.

## 공식 설정 참고

- [Supabase API 키: publishable과 secret 구분](https://supabase.com/docs/guides/api/api-keys)
- [RLS, 인증 역할과 익명 로그인 사용자](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Site URL과 허용 Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [사용자 지정 SMTP와 기본 발송 제한](https://supabase.com/docs/guides/auth/auth-smtp)
