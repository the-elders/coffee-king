# 보안

## 위협 5개

| ID | 위협 | 방어 위치 | 테스트 |
| --- | --- | --- | --- |
| S-01 | 금액 조작 | `ordering`의 `calculateTotals`(서버 단가), 승인 전 저장 금액 대조 | 구현 PR이 추가 |
| S-02 | 승인·환불 중복, 승인 위조 | CONFIRMING 조건부 UPDATE, 결제 시도별 Idempotency-Key(UUID, `payment_attempts`에 승인 전 저장), `order_id`·`payment_key` 고유, `confirm_order` 트랜잭션, 취소 선점과 저장한 취소 키 | 구현 PR이 추가 |
| S-03 | 남의 주문 조회·취소 | 32바이트 토큰(해시 저장), HttpOnly·Secure·SameSite=Lax 쿠키, 24시간 서버 검사, 취소는 `cancel_order`가 해시·만료·`WAITING`을 한 번에 확인 | 구현 PR이 추가 |
| S-04 | 권한 우회(타 출처, 일반 회원의 관리자 행위, DB 직접 접근) | `withMutationGuard`, `requireAdmin`(getUser + `admin_users`), RLS, RPC EXECUTE 회수, 보안 헤더 | 구현 PR이 추가 |
| S-05 | 비밀값 노출 | `server-only`, env 검증, `NEXT_PUBLIC_` 허용 목록, `.gitignore`, gitleaks | 구현 PR이 추가, CI `check`의 gitleaks |

테스트는 해당 기능을 구현하는 PR에 함께 넣습니다.

## 체크리스트

| ID | 확인 | 상태 |
| --- | --- | --- |
| SEC-01 | 클라이언트가 보낸 가격·금액을 믿지 않는다 | P0-03 |
| SEC-02 | 금액이 다르면 토스를 부르지 않는다 | P0-05 |
| SEC-03 | status가 DONE일 때만 확정한다 | P0-05 |
| SEC-04 | 모든 변경 라우트가 guard를 거친다(로그인·승인 포함) | 공통 기반 PR |
| SEC-05 | 모든 테이블 RLS, anon·authenticated 접근 0 | 초기 스키마 PR |
| SEC-06 | 새 RPC는 anon·authenticated·PUBLIC EXECUTE를 회수한다 | 초기 스키마 PR |
| SEC-07 | 관리자 API는 매 요청 `getUser()` UID를 대조한다 | P0-13 |
| SEC-08 | 비회원 토큰은 원문을 저장·기록하지 않는다 | P0-09 |
| SEC-09 | 주문·관리자 응답은 `private, no-store` | 공통 기반 PR |
| SEC-10 | 보안 헤더: nosniff, X-Frame-Options DENY, Referrer-Policy | 공통 기반 PR |
| SEC-11 | 토스는 테스트 키만. fake는 `PAYMENT_PROVIDER=fake`이고 `NODE_ENV`가 development·test이며 `VERCEL`·`VERCEL_ENV`·`VERCEL_TARGET_ENV`가 모두 없을 때만 켜진다(`env.test.ts`) | 공통 기반 PR |
| SEC-12 | 저장소에 비밀값이 없다(전체 이력) | CI `check`의 gitleaks |
| SEC-13 | 취소의 결제 키·환불액은 DB에서만 가져온다 | P1-01 |
| SEC-14 | 비회원 토큰은 쿠키로만 전달한다(URL·localStorage·로그 금지) | P0-09, P1-01 |
| SEC-15 | 승인 멱등키는 결제 시도마다 새로 발급하고 토스 호출 전에 저장한다 | P0-06 |
| SEC-16 | Demo Reset은 관리자만, guard를 거치고 메뉴·관리자는 지우지 않는다 | P0-21 |

## 로그에 남기지 않는 값

- 쿠키, 비회원 토큰, 세션·액세스 토큰
- `Authorization` 등 인증 헤더
- 토스 요청·응답 원문, 시크릿 키, `paymentKey` 전체
- 비밀번호, 이메일

`payment_logs`에는 내부 주문 ID, 결제·주문의 이전·이후 상태, 오류 코드만 남깁니다.

## 요청 제한 (권장)

취소 횟수 제한을 앱에 직접 만들지 않습니다. 대신 로그인 없이 부를 수 있는 변경 경로(주문 생성, 승인, 취소)에 배포 플랫폼의 기본 요청 제한을 두기를 권장합니다. 설정은 [배포 절차](09-demo-runbook.md)에 있습니다.

## 키가 노출됐을 때

1. 먼저 폐기합니다. 파일이나 커밋을 지우는 것만으로는 부족합니다.
   - 토스: 개발자센터 → API 키 → 재발급
   - Supabase: 대시보드 → Project Settings → API Keys에서 해당 키를 폐기하고 새로 발급
2. Vercel 환경 변수와 각자의 `.env.local`을 새 값으로 바꾸고 다시 배포합니다.
3. 노출 기간의 주문·관리자 계정·로그를 확인합니다.
4. 저장소 이력에 남았으면 팀에 알리고 이력 정리를 결정합니다.

## 지금 하지 않는 것

nonce CSP, 자체 CSRF 토큰·세션, 상용 스캐너, 전역 COOP(결제 팝업과 충돌. 필요하면 `same-origin-allow-popups`).
