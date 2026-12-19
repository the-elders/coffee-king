# 0009. 잡히지 않은 예외는 Route Handler 경계에서 계약 형식의 오류로 바꾼다

## 상태

승인 — 2026-12-19 (저장소 소유자 결정. `src/shared`와 API 계약 변경 포함)

## 배경

500용 오류 코드가 없어, 라우트에서 예외가 던져지면 Next 기본 500이 나갔습니다. 화면이 `error.code`를 읽다 깨질 수 있습니다.

## 결정

- 화면과 서버가 함께 쓰는 `AppException`(`shared/domain`)을 두고 `INTERNAL_ERROR`(500)를 추가합니다.
- `withErrorHandling`이 예외를 `{ error: { code, message? } }`로 바꿉니다. `withMutationGuard`는 이것을 포함합니다.
- 업무 실패는 계속 `Result`로 돌려줍니다. 서버에서 예상 못 한 예외를 모두 잡아 500으로 바꾸는 곳은 이 경계 하나이며(잡은 오류를 `Result`로 바꾸는 catch는 허용), Next의 제어용 예외는 다시 던집니다.
- 결제 승인은 예상 못 한 예외를 503 `PAYMENT_UNKNOWN`으로 바꿉니다([0003](0003-payment-confirming.md)).

## 결과와 감수할 점

- 화면은 항상 같은 형식의 오류를 받습니다.
- 로그에 남기는 내용은 아래 "덧붙임: 오류 메시지와 로그"를 따릅니다.

## 검토한 대안

- 라우트마다 try/catch: 빠뜨리기 쉽고 형식이 갈립니다.
- `instrumentation.ts`의 `onRequestError`: 오류를 기록할 수만 있고 응답은 바꿀 수 없습니다.

## 덧붙임: 오류 메시지와 로그 (2026-12-19, 저장소 소유자 결정)

내부 로그용 내용과 외부 노출용 내용을 섞지 않습니다. 당시 코드에서 가장 많이 쓰던 방식(코드로 구분하고 `message`에는 값만)을 규칙으로 정했습니다.

- 고객에게 보이는 문구는 서버가 만들지 않습니다. 화면이 코드로 고릅니다. 기본은 `src/shared/domain/errors.ts`의 `ERROR_MESSAGES`(`Record<ErrorCode, string>`)이고(과거 결정: `shared/ui`에 두었음), [화면 흐름](../06-ux-flows.md)에 정한 상황별 문구는 화면이 써도 됩니다.
- 응답의 `message`는 화면이 쓸 값(ID 등)만 담습니다. 사람용 문구, DB 오류, 스택, 이메일은 넣지 않습니다.
- `cause`와 내부 상세는 응답에 싣지 않습니다. 5xx일 때만 예외 이름·message와 `cause`의 이름·message를 로그에 남깁니다. 스택은 남기지 않습니다.
- 로그에는 원시 URL 대신 경로 템플릿(`routeTemplate.ts`)을 남깁니다. URL의 ID는 검증 전 입력값입니다.
- 결제 경로(`/api/payments/*`, 손님·관리자의 `cancel`, 관리자 `recheck`)와 템플릿에 없는 경로는 P0-19에 따라 경로 템플릿과 오류 코드만 남깁니다. 결제 라우트를 다른 경로에 만들면 `withErrorHandling`의 `PAYMENT_ROUTE`에 추가해야 합니다.

감수할 점:

- `message`에 값만 담는지는 타입으로 강제하지 못합니다. `routes.test.ts`(도입 예정)는 문자열로 적은 문구만 잡으며, 변수로 넘기는 값은 리뷰에서 확인합니다.
- 결제 경로가 아닌 곳의 로그에는 외부 라이브러리의 message가 그대로 남아, 입력값이 섞일 수 있습니다.
- 결제 경로의 장애는 상세 없이 재현으로 추적합니다.

덧붙임(2026-12-19): 오류 코드와 기본 문구(`ERROR_MESSAGES`)는 `src/shared/domain/errors.ts` 한 파일에 모듈별 구역으로 둡니다. 서버 코드는 문구를 가져오지 않습니다(eslint). 각 모듈 구역은 [08](../08-schedule-roles.md)의 담당이 혼자 정해 추가합니다.
