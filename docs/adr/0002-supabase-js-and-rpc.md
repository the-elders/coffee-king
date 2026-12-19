# 0002. ORM 없이 supabase-js + RPC

## 상태

승인 — 2026-12-19

## 배경

결제 확정·취소·수령 완료는 여러 행을 한 번에 바꿔야 합니다. supabase-js는 요청을 넘는 트랜잭션을 만들 수 없습니다.

## 결정

읽기와 단일 문장 변경은 supabase-js(생성 타입 사용), 여러 행의 원자적 변경은 Postgres 함수(`confirm_order`, `cancel_order`, `finish_cancel`, `complete_order`)로 합니다. 함수는 `service_role`만 실행합니다.

## 결과와 감수할 점

- 정합성이 DB에 모이고 pgTAP으로 검사할 수 있습니다.
- 팀원이 PL/pgSQL을 읽어야 합니다.
- 주문 생성(`orders` 뒤에 `order_items`)은 원자적이지 않습니다. 항목 저장이 실패하면 오류를 돌려주고 결제로 넘기지 않습니다. 남는 PENDING 주문은 무해합니다. 문제가 되면 RPC를 추가합니다.

## 검토한 대안

- Prisma·Drizzle: 연결 설정과 마이그레이션 도구가 하나 더 생기고, RLS·함수는 여전히 SQL로 관리해야 합니다.
