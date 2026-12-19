# API 계약

## 공통

- 모든 응답은 JSON이며 `Cache-Control: private, no-store`입니다. `shared/server/http/respond.ts`를 씁니다.
- **guard**가 "예"인 요청은 `withMutationGuard`를 거칩니다.
  - `Origin`이 `APP_ORIGIN`과 정확히 같아야 합니다. 아니면 403 `FORBIDDEN_ORIGIN`.
  - `Content-Type: application/json`이어야 합니다. 아니면 415.
  - `x-coffee-king: 1` 헤더가 있어야 합니다. 아니면 403 `FORBIDDEN`.
  - 클라이언트는 `shared/domain/mutation.ts`의 `mutationHeaders`를 씁니다. 본문이 없어도 `{}`를 보냅니다.
- 응답 봉투([ADR 0010](adr/0010-response-envelope.md)):
  - 성공(2xx): `{ "data": <값> }`. 본문이 없는 성공은 `{ "data": {} }`입니다.
  - 실패: `{ "error": { "code": "...", "message": "..." } }`. `message`는 없을 수 있습니다.
  - 이 문서의 성공 응답(`→ 스키마`, 응답 표의 값)은 모두 `data` 안의 값입니다. zod 응답 스키마도 `data`만 검사합니다. 요청 본문에는 봉투가 없습니다.
  - 서버는 `respond.ts`의 `successResponse`·`errorResponse`로만 응답합니다.
  - 타입은 `shared/domain/apiResponse.ts`의 `ApiSuccess<T>`·`ApiFailure`·`ApiResponse<T>`입니다.
- 오류 메시지([ADR 0009](adr/0009-app-exception.md)):
  - 화면은 오류를 `code`로 구분합니다. 기본은 공통 문구표(`shared/domain/errors.ts`의 `ERROR_MESSAGES`)를 쓰고, [화면 흐름](06-ux-flows.md)에 정한 상황별 문구는 화면이 써도 됩니다. 서버는 문구를 만들지 않습니다.
  - `message`에는 화면이 쓸 값(메뉴 ID, 요구사항 ID 등)만 담습니다. 사람용 문구나 내부 정보(DB 오류, 스택, 이메일 등)를 넣지 않습니다.
  - 내부 상세는 `AppException`의 `cause`에 둡니다. `cause`는 응답에 나가지 않습니다.
- 스키마 이름은 코드의 zod 스키마 이름과 같습니다. 각 모듈의 `index.ts`에서 가져옵니다.
- 지금 구현된 엔드포인트는 `GET /api/health`뿐입니다. 나머지의 501 `NOT_IMPLEMENTED`(message = 요구사항 ID) 스텁은 공통 기반 PR에서 도입 예정입니다. 구현 PR은 그 엔드포인트의 `TODO(ID)` 스텁을 지웁니다.
- `GET /api/health`(배포 확인용, 인증 없음) → `{ "data": { ok, commit } }`. 지금은 DB 검사 없이 200을 돌려줍니다. (공통 기반 PR에서 도입 예정) DB 검사가 실패(`false`)하면 503이며, 이때만 예외로 실패 상태에도 `data`(`ok: false`)를 보냅니다. 설정 누락처럼 검사 중 예외가 나면 다른 API와 같이 500 `INTERNAL_ERROR`이고 `commit`이 없습니다.

인증 표기: 없음 / 토큰(주문 쿠키 또는 로그인한 본인) / 회원 / 관리자.

## 고객

| 메서드·경로 | 요청 → 응답 | ID | 인증 | guard |
| --- | --- | --- | --- | --- |
| `GET /api/menu` | → `MenuListResponse` | P0-01 | 없음 | 아니오 |
| `POST /api/orders` | `CreateOrderRequest` → `CreateOrderResponse` + 조회 쿠키 | P0-03, P0-04, P0-09 | 없음(회원이면 user_id 연결) | 예 |
| `GET /api/orders` | → `MyOrdersResponse` | P0-12 | 토큰 | 아니오 |
| `GET /api/orders/{orderId}` | → `OrderStatusResponse` | P0-10 | 토큰 | 아니오 |
| `POST /api/orders/{orderId}/cancel` | `CancelMyOrderRequest` → `CancelMyOrderResponse` ([취소](#취소-p1-01)) | P1-01 | 토큰 | 예 |
| `POST /api/payments/confirm` | `ConfirmPaymentRequest` → `ConfirmPaymentResponse` | P0-05~P0-08 | 토큰 | 예 |

토스에서 돌아오는 GET(`/payment/success`)은 **표시만** 합니다. 화면이 `POST /api/payments/confirm`을 부르고, 서버가 주문 소유를 확인한 뒤 승인합니다. 서버는 결제 시도(paymentKey)마다 UUID 멱등키를 발급해 `payment_attempts`에 금액과 함께 저장한 뒤 토스를 부릅니다. 같은 paymentKey의 재시도는 같은 키를 씁니다.

승인 결과에 따른 응답:

| 상황 | 응답 | 화면 |
| --- | --- | --- |
| 확정(이미 확정 포함) | 200 `data.paymentStatus: PAID` | 주문 상태 화면으로 |
| 금액 불일치 | 409 `AMOUNT_MISMATCH` | 장바구니로 |
| 결제사 거절 | 402 `PAYMENT_REJECTED` | 다시 결제 안내 |
| 다른 요청이 승인 중 | 409 `PAYMENT_IN_PROGRESS` | 확인 중, 조회 |
| 결과 모름 | 503 `PAYMENT_UNKNOWN` | 확인 중, 조회. 재결제 버튼 없음 |

## 취소 (P1-01)

요청 본문은 `{}`입니다. 결제 키와 환불액은 요청에서 받지 않고 DB 값만 씁니다. 항상 전액 환불입니다.

권한은 로그인한 주문 본인, 또는 **회원 주문이 아닌 주문**의 유효한 주문 쿠키입니다.

| 상황 | 응답 |
| --- | --- |
| 취소 완료(이미 취소된 주문의 재요청 포함) | 200 `data`: `CANCELLED`, `REFUNDED` |
| 선점했지만 환불 확인 전(재요청 포함) | 202 `data`: `CANCELLING`, `PAID` |
| 타 출처, 전용 헤더 없음 | 403 (DB·토스 호출 없음) |
| 쿠키 없음, 다른 주문의 토큰, 만료 토큰, 없는 주문 | 404 `NOT_FOUND` (구분하지 않음, 변경 없음) |
| `WAITING`이 아님(접수됨 등), 미결제 | 409 `INVALID_TRANSITION` |

처리 순서:

1. `cancel_order`로 확인과 선점을 한 번에 합니다.
2. 토스 전액 취소를 저장한 `cancel_idempotency_key`로 요청합니다.
3. `CANCELED`가 확인되면 `finish_cancel`을 부릅니다.
4. 결과를 모르면 202를 돌려줍니다. 같은 요청이 다시 오거나 관리자가 "재확인"하면 토스를 먼저 조회하고, 취소 전일 때만 같은 키로 다시 요청합니다.

정상적인 중복 요청에서 토스 취소 호출은 1회이고, 장애를 복구해도 실제 환불은 1건입니다. 토스가 취소를 명확히 거절하면 `CANCELLING`에 두고 사람이 처리합니다([장애 대응](09-demo-runbook.md)).

## 관리자

| 메서드·경로 | 요청 → 응답 | ID | 인증 | guard |
| --- | --- | --- | --- | --- |
| `POST /api/admin/login` | `LoginRequest` → `SessionResponse` | P0-13 | 없음(관리자 아니면 403) | 예 |
| `POST /api/admin/logout` | `LogoutRequest` → `{}` | P0-13 | 관리자 | 예 |
| `GET /api/admin/orders` | → `AdminBoardResponse` | P0-14, P0-15 | 관리자 | 아니오 |
| `GET /api/admin/orders/history` | → `AdminHistoryResponse` | P1-03 | 관리자 | 아니오 |
| `POST /api/admin/orders/{orderId}/status` | `AdvanceOrderRequest` → `OrderStatusResponse` | P0-14 | 관리자 | 예 |
| `POST /api/admin/orders/{orderId}/cancel` | `AdminCancelOrderRequest` → `{}` (완료 200, 처리 중 202) | P1-01 | 관리자 | 예 |
| `POST /api/admin/orders/{orderId}/recheck` | `{}` → `ConfirmPaymentResponse` (승인 확인 중·취소 처리 중 복구) | P0-07, P1-01 | 관리자 | 예 |
| `GET /api/admin/menu` | → `MenuListResponse` | P0-16 | 관리자 | 아니오 |
| `PATCH /api/admin/menu/{menuId}` | `SetSoldOutRequest` → `SetSoldOutResponse` | P0-16 | 관리자 | 예 |
| `POST /api/admin/demo-reset` | `{}` → `{}` | P0-21 | 관리자 | 예 |

## 회원 (P1, `FEATURE_LOYALTY`)

기능 플래그는 서버 런타임 환경 변수입니다(`NEXT_PUBLIC_` 아님). 바꾸면 재배포해야 반영됩니다.

| 메서드·경로 | 요청 → 응답 | ID | 인증 | guard |
| --- | --- | --- | --- | --- |
| `POST /api/member/signup` | `SignupRequest` → `SessionResponse` | P1-02 | 없음 | 예 |
| `POST /api/member/login` | `LoginRequest` → `SessionResponse` | P1-02 | 없음 | 예 |
| `POST /api/member/logout` | `LogoutRequest` → `{}` | P1-02 | 회원 | 예 |
| `GET /api/member/stamps` | → `StampsResponse` | P1-02 | 회원 | 아니오 |

## 오류 코드

코드와 기본 문구의 원본은 `src/shared/domain/errors.ts` 한 파일입니다. 모듈별 구역으로 나누고, 새 코드는 자기 구역 맨 아래에 넣습니다. G1에 아래 표의 코드와 문구를 모두 채웁니다. 「기본 문구」 열은 B가 G1에 채웁니다.

| 코드 | HTTP | 뜻 | 기본 문구 |
| --- | --- | --- | --- |
| `VALIDATION_FAILED` | 400 | 입력 형식 오류 | |
| `EMPTY_ORDER` | 400 | 빈 주문 또는 0원 | |
| `INVALID_QUANTITY` | 400 | 수량·항목 수 오류 | |
| `INVALID_OPTION` | 400 | 허용되지 않거나 중복된 옵션 | |
| `UNAUTHENTICATED` | 401 | 로그인 필요 | |
| `PAYMENT_REJECTED` | 402 | 결제사 거절 | |
| `FORBIDDEN` | 403 | 권한 없음 | |
| `FORBIDDEN_ORIGIN` | 403 | 허용되지 않은 출처 | |
| `NOT_FOUND` | 404 | 없음(남의 주문도 이 코드) | |
| `MENU_NOT_FOUND` | 404 | 없는 메뉴 | |
| `MENU_SOLD_OUT` | 409 | 품절. message = 메뉴 ID | |
| `AMOUNT_MISMATCH` | 409 | 결제 금액 불일치 | |
| `INVALID_TRANSITION` | 409 | 허용되지 않는 상태 변경 | |
| `PAYMENT_IN_PROGRESS` | 409 | 승인 중 | |
| `TOKEN_EXPIRED` | 410 | 조회 쿠키 만료 | |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | JSON이 아님 | |
| `INTERNAL_ERROR` | 500 | 예상 못 한 서버 오류. message 없음 | |
| `NOT_IMPLEMENTED` | 501 | 구현 전 | |
| `PAYMENT_UNKNOWN` | 503 | 승인 여부 확인 중 | |

### 공통 예외 ([ADR 0009](adr/0009-app-exception.md))

- 업무 실패는 지금처럼 `Result`와 `errorResponse`로 돌려줍니다. 던져야 할 때만 `shared/domain/appException.ts`의 `throw new AppException(code, message?, { cause })`를 씁니다. `message`는 응답에 나가므로 값만 담습니다(`INTERNAL_ERROR`의 message는 서버가 버립니다).
- 서버: `GET`은 `withErrorHandling`으로 감쌉니다. 변경 메서드는 `withMutationGuard`에 포함돼 있습니다. `AppException`은 그 코드로, 그 밖의 예외는 500 `INTERNAL_ERROR`로 나갑니다.
- 5xx만 서버 로그에 남깁니다. 메서드, 경로 템플릿(예: `/api/orders/[orderId]`, 원시 URL 아님), 코드, 예외 이름, 예외 message와 `cause`의 이름·message이며 스택은 남기지 않습니다. 결제 경로(`/api/payments/*`, 손님·관리자의 `cancel`, 관리자 `recheck`)는 경로 템플릿과 코드만 남깁니다(P0-19).
- `POST /api/payments/confirm`은 예상 못 한 예외와 `INTERNAL_ERROR`를 503 `PAYMENT_UNKNOWN`으로 바꿉니다.
- 클라이언트 컴포넌트(`'use client'`)는 API를 `shared/domain/apiFetch.ts`의 `apiFetch(url, 스키마, init?)`로 부릅니다. 서버 컴포넌트(`page.tsx`·`layout.tsx`)는 모듈의 `server.ts`를 직접 부르고 `apiFetch`를 쓰지 않습니다. 던지지 않고 `Result`를 돌려줍니다. 성공이면 `data`를 스키마로 검사한 값, 실패면 `parseApiError`로 읽은 오류입니다.
  - `fetch` 실패, JSON이 아님, 봉투·스키마 불일치는 `init.fallback`(기본 `INTERNAL_ERROR`)입니다. `data`와 `error`가 함께 있거나 상태 코드와 봉투가 어긋나도 불일치입니다.
  - 결제 승인 화면은 반드시 `fallback: "PAYMENT_UNKNOWN"`을 넘깁니다.
  - 변경 요청의 `mutationHeaders`는 `init.headers`로 직접 넘깁니다.
