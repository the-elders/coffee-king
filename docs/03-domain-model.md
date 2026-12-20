# 도메인 모델

값의 원본은 `supabase/migrations`(테이블·제약)와 `src/shared/domain/status.ts`(상태·전이)입니다. 이 문서는 요약과 금지 전이를 설명합니다. 둘을 함께 고칩니다.

## 테이블

| 테이블 | 내용 | 핵심 제약 |
| --- | --- | --- |
| `menus` | 메뉴, 가격, 품절, 쿠폰 대상 | 이름 고유, 가격 > 0 |
| `menu_options`, `menu_option_links` | 옵션과 메뉴별 허용 옵션 | 옵션 가격 ≥ 0 |
| `orders` | 주문 | `order_id` 고유(토스 규격 6~64자), `payment_key` 고유, `(order_date, display_no)` 고유, 총액 > 0, 상태 조합 CHECK, 확정 전에는 번호 없음 |
| `payment_attempts` | 결제 시도(paymentKey)별 확정 금액과 승인 멱등키(UUID) | `payment_key` 고유, `idempotency_key` 고유, 금액 > 0, 주문 FK |
| `order_items` | 주문 시점 스냅샷(메뉴명·기본 단가·옵션 단가·최종 단가·옵션·수량·소계) | `unit_price = base_unit_price + option_unit_price`, `subtotal = unit_price × quantity` |
| `daily_counters` | 날짜별 마지막 주문번호 | 날짜가 PK |
| `payment_logs` | 상태 전이와 오류 코드만 | 원문 저장 칸이 없음 |
| `guest_order_tokens` | 비회원 조회 토큰의 SHA-256 해시와 만료 | 해시 형식 CHECK |
| `admin_users` | 관리자 명단(auth 사용자 ID) | |
| `stamps`, `coupons` | P1 적립·발급 기록 | 음료 단위 적립 중복 방지, `(user_id, seq)`·`(user_id, milestone_seq)` 고유 |

인덱스: `orders(created_at, order_status)`, `order_items(order_ref)`.

모든 테이블은 RLS를 켜고 정책을 두지 않습니다. `service_role`만 접근합니다.

회원 스탬프는 주문 수령 완료 시 유료 음료 1잔당 1개 적립합니다. 한 주문의 같은 주문 항목·잔 순번은 한 번만 적립할 수 있고, 동일 회원의 스탬프 순번도 중복될 수 없습니다. 스탬프 10개마다 무료 아메리카노 쿠폰 1장을 발급하며, `(user_id, milestone_seq)`로 같은 10개 단위 적립 기준의 중복 발급을 막습니다. 쿠폰 사용은 MVP 범위에 포함하지 않습니다.

승인 멱등키는 결제 시도마다 서버가 UUID로 발급합니다. 토스를 부르기 전에 `payment_attempts`에 그 시도의 금액과 함께 저장하고, 같은 paymentKey로 다시 오면 저장한 키를 그대로 보냅니다. `orders.cancel_idempotency_key`는 취소를 선점할 때 정해지고, 재시도해도 같은 값을 보냅니다. `payment_logs`는 결제 상태와 주문 상태의 전이를 남깁니다.

## 결제 상태

```
PENDING ──승인 요청──▶ CONFIRMING ──토스 DONE──▶ PAID ──환불 확인──▶ REFUNDED
   │                        │
   └──── 결제 실패 ─────────┴──명확한 거절──▶ FAILED
```

- `PENDING → CONFIRMING`은 조건부 UPDATE이며 이때 `payment_key`를 저장합니다. 그 전에 `payment_attempts`에 시도를 저장합니다. 성공한 요청 하나만 토스를 부릅니다.
- 결과를 모르면(시간 초과, 5xx, 처리 중) `CONFIRMING`에 머뭅니다. 조회로 확인합니다.
- 손님이 화면을 벗어난 것만으로 `FAILED`로 바꾸지 않습니다.

**금지:** `PENDING → PAID`, `FAILED → 그 외`(다시 결제하려면 새 주문), `PAID → PENDING/CONFIRMING/FAILED`, `REFUNDED → 그 외`.

## 주문 상태

```
(확정) ─▶ WAITING ─▶ PREPARING ─▶ READY ─▶ COMPLETED
          접수 대기      제조 중     준비 완료   수령 완료
             │            │          │
             └────────────┴──────────┴──▶ CANCELLING ──환불 확인──▶ CANCELLED
                                          취소 처리 중
```

| 동작 | 누가 | 가능한 상태 |
| --- | --- | --- |
| 접수·준비 완료·수령 완료 | 관리자 | 순서대로만 |
| 취소 | 고객 본인(비회원 쿠키 또는 로그인) | `WAITING` |
| 거절·취소 | 관리자 | `WAITING`, `PREPARING`, `READY` |

거절 사유: `OUT_OF_STOCK`(재료 소진), `TOO_BUSY`(주문량 초과), `CLOSED`(영업 종료), `OTHER`(기타).

- 취소는 먼저 `CANCELLING`으로 **선점**합니다(조건부 UPDATE). 직원 접수와 겹치면 먼저 바꾼 쪽만 성공합니다.
- `CANCELLING`은 결제 상태가 아직 `PAID`입니다. 토스에서 취소가 확인되면 `REFUNDED`와 `CANCELLED`가 함께 바뀝니다.
- 결과를 모르거나 저장에 실패하면 `CANCELLING`에 머물고 접수할 수 없습니다. 토스 조회로 복구합니다.

**금지:** 단계 건너뛰기, 뒤로 가기, `CANCELLING`을 거치지 않은 취소, `CANCELLING`에서 `CANCELLED`가 아닌 상태로 가기, `COMPLETED`·`CANCELLED`에서 나가기.

## 유효한 조합

| 결제 상태 | 주문 상태 |
| --- | --- |
| `PENDING`, `CONFIRMING`, `FAILED` | 없음(`null`, 주문 미확정) |
| `PAID` | `WAITING`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLING` |
| `REFUNDED` | `CANCELLED` |

## RPC

| 함수 | 하는 일 | 요구사항 |
| --- | --- | --- |
| `confirm_order(order_id, payment_key, amount)` | 확정 + 주문번호 발급 | P0-08 |
| `cancel_order(order_id, actor, token_hash, user_id, reason)` | 권한 확인 + `CANCELLING` 선점 + 취소 키 저장 | P1-01 |
| `finish_cancel(order_id)` | 환불 확인 뒤 `CANCELLED` + `REFUNDED` | P1-01 |
| `complete_order(order_id)` | 수령 완료 + 스탬프 | P0-14, P1-02 |
| `kst_date(timestamptz)` | 영업일 계산 | P0-08 |
| `demo_reset()` | 시연 초기화(P0-21 범위) | P0-21 |

함수는 새 마이그레이션에서 만들거나 바꿉니다. G4 전까지는 `ALTER`·`DROP FUNCTION`을 쓸 수 있습니다. 함수를 다시 만들면 `EXECUTE` 회수·부여를 다시 합니다.

## 금액

`order_items.base_unit_price`는 주문 시점의 기본 메뉴 1잔 가격, `option_unit_price`는 선택 옵션 가격 합계의 1잔 가격 스냅샷입니다. `unit_price = base_unit_price + option_unit_price`이며, `unit_price`가 옵션 가격을 포함한 최종 1잔 단가입니다. `subtotal = unit_price × quantity`입니다. 모든 금액은 원화 정수입니다. 주문 항목은 메뉴명과 선택 옵션의 이름·가격도 JSON 스냅샷으로 보존합니다. 계산은 `ordering`의 `calculateTotals` 하나만 씁니다. 항목 20개, 항목당 수량 20까지입니다.
