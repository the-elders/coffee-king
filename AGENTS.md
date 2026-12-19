# AI 작업 규칙

이 파일이 AI 작업 규칙의 유일한 위치입니다. 어떤 AI 도구를 쓰든 이 파일을 따릅니다. CLAUDE.md와 GEMINI.md는 이 파일을 가리키는 한 줄입니다. 브랜치·PR·병합 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)에 있습니다.

## 시작하기 전에 읽기

1. [01-mvp-scope](docs/01-mvp-scope.md): 요구사항 ID
2. [03-domain-model](docs/03-domain-model.md), [04-api-contract](docs/04-api-contract.md)
3. 화면을 만들면 [06-ux-flows](docs/06-ux-flows.md)
4. [08-schedule-roles](docs/08-schedule-roles.md): 자기 역할의 담당 경로
5. 민감 경로를 바꾸면 [05-security](docs/05-security.md)

이 저장소의 Next.js는 16입니다. `middleware.ts`가 아니라 `src/proxy.ts`이고, `next lint` 대신 `eslint .`입니다. 모르는 API는 `node_modules/next/dist/docs/`에서 확인합니다.

## 세션 규칙

- 세션 하나 = 요구사항 하나 = 브랜치 하나 = PR 하나입니다.
- 멈추고 사람에게 묻는 경우는 셋뿐입니다.
  - 자기 담당 경로([08](docs/08-schedule-roles.md)) 밖을 바꿀 때
  - 하네스 경로를 바꿀 때: `.github/**`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.dependency-cruiser.*`, `.claude/**`. 하네스 경로의 원본은 이 목록입니다.
  - CI·배포 설정을 바꿀 때
  자기 담당 경로 안에서는 묻지 않고 정합니다. 사람에게 물어 허락을 받으면 바꿔도 됩니다. 병합에 승인은 필요 없습니다.
- 같은 검사 오류를 3번 연속 못 고치면 우회 코드를 쓰지 말고 멈춰서 보고합니다. 우회 코드는 검사 끄기, `any`, skip, 규칙 예외 추가, 테스트 약화입니다.
- 작업 중에는 `pnpm check`를 돌립니다. DB 테스트와 E2E는 CI가 돌립니다.
- 테스트나 검사 규칙을 약하게 바꾸지 않습니다.
- **AI는 커밋까지만 합니다.** push, PR 생성, 병합은 반드시 사람이 합니다. AI가 혼자 판단해서 push하거나 PR을 만들거나 병합하지 않습니다.
- AI는 GitHub에 댓글, 리뷰, 답글, 이슈를 쓰지 않습니다.
- 리뷰만 맡은 세션은 파일을 바꾸지 않고, 설치·빌드·DB 실행을 하지 않습니다. diff와 CI 결과만 봅니다.
- 리뷰 지적은 AI가 고치고 사람이 확인합니다.

## 커밋 전 실행 검토

- 개발을 마치면 커밋하기 전에 구현한 기능을 직접 한 번 돌려 보며 검토합니다. 앱을 띄워 해당 API를 호출하거나 화면 흐름을 따라가 보고, 요구사항(01의 ID)대로 동작하는지 확인합니다.
- 실행 검토에 DB가 필요하면 로컬 Supabase를 띄워도 됩니다. 결제는 fake 결제로 돌립니다. 이것은 테스트 실행이 아니라 동작 확인입니다.
- 돌려 볼 수 없는 부분(예: 실제 토스 결제, 휴대폰 소리)은 억지로 대체하지 않고 "못 해 본 것"에 이유와 함께 적습니다.
- 결과는 요구사항 ID마다 한 줄로 적습니다.
  `[ID] 띄운 방법(명령·환경) → 돌려 본 것(요청 또는 화면 경로와 입력) → 확인한 것(기대 결과와 실제 결과, 일치 여부) / 못 해 본 것: 무엇과 이유`
  예: `[P0-03] pnpm dev + 로컬 Supabase, fake 결제 → POST /api/orders(아메리카노 2잔, 샷 추가) → 200, 총액 9000 PENDING 저장 (일치), 품절 메뉴는 409 MENU_SOLD_OUT (일치) / 못 해 본 것: 없음`

## 작업 종료 보고

끝나면 아래 순서로 보고합니다.
1. 커밋 SHA와 바꾼 파일
2. 실행 검토 결과(위 형식)
3. PR 제목을 코드 블록 하나에 넣습니다. 영어로, `타입(ID): summary` 형식입니다.
4. PR 본문을 다른 코드 블록 하나에 넣습니다. 한국어로, [PR 템플릿](.github/pull_request_template.md) 순서대로 씁니다. 「실행 검토」에는 2의 결과를 그대로 넣습니다.

## AI 흔적 금지 (원본: CONTRIBUTING.md)

- 커밋 메시지, PR 제목·본문, 코드 주석에 AI 공동 작성자 줄(`Co-authored-by`), AI 서명, AI 도구 이메일을 넣지 않습니다. 도구의 기본 설정보다 이 규칙이 우선합니다.
- 커밋 작성자는 사람 본인의 git 계정 그대로 둡니다.
- `--no-verify`로 훅을 건너뛰지 않습니다. 훅이나 CI가 거절하면 흔적을 지웁니다.

## 새 코드는 어디에

| 만드는 것 | 위치 |
| --- | --- |
| 페이지 | `src/app/**/page.tsx`·`layout.tsx`. 서버 컴포넌트이고 조립만 합니다. `'use client'`를 쓰지 않습니다. 데이터는 모듈의 `server.ts`를 직접 부르고, `apiFetch`를 쓰지 않습니다 |
| 클라이언트 컴포넌트 | `src/modules/<기능>/ui/`(`'use client'`). API는 `apiFetch`로만 부릅니다 |
| API | `src/app/api/**/route.ts`. 파싱 → 모듈 호출 → 응답만 합니다 |
| 업무 규칙(순수 함수), zod 스키마 | `src/modules/<기능>/domain/` |
| DB·토스·인증을 쓰는 코드 | `src/modules/<기능>/server/`. `server.ts`(첫 줄 `import "server-only";`)로 내보냅니다 |
| 오류 코드와 기본 문구 | `src/shared/domain/errors.ts` 한 파일. 자기 모듈 구역 맨 아래에 추가합니다 |
| 여러 모듈이 쓰는 값·형식 | `src/shared/` ([08](docs/08-schedule-roles.md)의 담당) |
| DB 변경 | `supabase/migrations/`에 새 파일, 그 뒤 `pnpm db:types` (A만) |

모듈은 첫 커밋에 모두 등록되어 있습니다. 새 모듈이 필요하면 경계 설정을 바꿔야 하므로 묻습니다.

## 경계 규칙

- app은 모듈의 `index.ts`·`server.ts`만 가져옵니다.
- 다른 모듈의 `domain/`·`server/`·`ui/`를 직접 가져오지 않습니다.
- 모듈 의존은 한 방향입니다: `menu ← cart ← ordering ← payment`.
- `ui`·`index.ts`에서 서버 코드에 닿지 않습니다. `domain`은 react·next·supabase를 모릅니다.
- `src/shared`는 모듈을 가져오지 않습니다.

규칙에 걸리면 규칙을 고치지 말고 코드를 옮깁니다. 검사는 `.dependency-cruiser.cjs`와 eslint가 합니다.

## API와 오류

- 응답은 `successResponse`·`errorResponse`로만 만듭니다. 성공은 `{ data }`, 실패는 `{ error: { code, message? } }`입니다. 라우트에서 `Response.json`, `new Response`, `NextResponse`를 직접 쓰지 않습니다.
- 상태를 바꾸는 라우트는 `withMutationGuard`를 거칩니다.
- 예상 못 한 서버 예외를 500 `INTERNAL_ERROR`로 바꾸는 곳은 `withErrorHandling` 하나뿐입니다. 결제 승인만 503 `PAYMENT_UNKNOWN` 옵션을 씁니다.
- 업무 실패는 `Result`와 오류 코드로 돌려줍니다. 오류를 삼키는 catch는 금지입니다. 잡은 오류를 `Result`로 바꿔 돌려주는 catch는 괜찮습니다.
- 서버는 고객용 문구를 만들지 않습니다. 서버 코드는 `ERROR_MESSAGES`를 가져오지 않습니다(eslint가 막음). `message`에는 화면이 쓸 값(ID 등)만 넣습니다.
- 결제 승인의 멱등키는 결제 시도마다 서버가 UUID로 발급합니다. 토스를 부르기 전에 `payment_attempts`에 금액과 함께 저장합니다.
- 결제 어댑터는 `src/shared/server/env.ts` 한 곳에서 고릅니다. fake는 아래 세 조건이 모두 맞을 때만 켭니다. 다른 조건으로 켜지 않습니다.
  - `PAYMENT_PROVIDER=fake`
  - `NODE_ENV`가 `development` 또는 `test`
  - `VERCEL`·`VERCEL_ENV`·`VERCEL_TARGET_ENV`가 모두 없음

## 금지

- `NEXT_PUBLIC_`에 비밀값이나 기능 플래그 넣기. P1 플래그는 서버 환경 변수이고, 서버 컴포넌트가 읽어 props로 넘깁니다. 플래그를 읽는 페이지는 동적 렌더링입니다.
- 브라우저에서 DB에 쓰기, Server Action(`'use server'`)
- JS에서 날짜로 영업일·주문번호 계산하기(DB가 합니다)
- 클라이언트가 보낸 가격·금액 믿기
- 테스트를 지우거나 `.skip`·`.only`·`.todo`·`.fixme`, pgTAP `todo()`·`skip()`로 넘기기
- 요구사항 ID 없는 `TODO` 주석, `FIXME`·`XXX`·`HACK` 주석. `TODO(P0-xx)`는 그 요구사항을 구현할 자리(스텁)에만 둡니다.
- 로그에 쿠키, 토큰, 인증 헤더, 토스 원문, `paymentKey` 전체, 비밀번호, 이메일 남기기

## 완료 기준

1. `pnpm check` 통과
2. 구현한 요구사항의 테스트를 같은 커밋에 넣고 통과. 그 요구사항의 `TODO(ID)`를 모두 지움
3. 커밋 전에 실행 검토를 한 번 하고, 결과를 위 형식으로 보고에 적음
4. 보고에 커밋 SHA, PR 제목 코드 블록(영어), PR 본문 코드 블록(한국어)을 넣음

## 명령어

| 명령 | 하는 일 |
| --- | --- |
| `pnpm dev` | 개발 서버 |
| `pnpm check` | lint + typecheck + depcruise + 단위 + 테스트 표시·TODO 검사 (Docker 불필요) |
| `pnpm db:start` / `db:stop` / `db:reset` | 로컬 Supabase |
| `pnpm db:types` | DB 타입 재생성 |
| `pnpm test:db` / `test:integration` / `test:e2e` | CI가 돌리는 층위별 테스트 |
| `pnpm format` | Prettier |
