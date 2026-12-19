# 결정 기록 (ADR)

새 결정은 [템플릿](0000-template.md)을 복사해 다음 번호로 쓰고 여기에 추가합니다. 한 쪽 이내로 씁니다.

| 번호 | 결정 |
| --- | --- |
| [0001](0001-stack.md) | Next.js + Supabase + Vercel |
| [0002](0002-supabase-js-and-rpc.md) | ORM 없이 supabase-js + RPC |
| [0003](0003-payment-confirming.md) | 결제 CONFIRMING, 결제 시도별 Idempotency-Key, 조회 복구 |
| [0004](0004-guest-token-cookie.md) | 비회원 조회 토큰은 HttpOnly 쿠키 |
| [0005](0005-auth.md) | Supabase Auth + 관리자 UID 대조 + Origin 검사 |
| [0006](0006-polling.md) | 5초 폴링 |
| [0007](0007-kst-in-db.md) | 날짜·주문번호는 DB에서 Asia/Seoul |
| [0008](0008-single-environment.md) | main 하나가 staging 겸 시연 환경 |
| [0009](0009-app-exception.md) | 공통 예외 `AppException`과 500 `INTERNAL_ERROR` |
| [0010](0010-response-envelope.md) | API 응답 봉투 `data` / `error` |
