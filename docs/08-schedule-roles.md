# 일정과 분담

## 담당 디렉터리

| 역할 | 담당 |
| --- | --- |
| A 백엔드·DB | `supabase/`, `modules/ordering`, `modules/payment`, `modules/order-tracking`, `modules/auth`, `app/api` 고객 경로, `src/shared/server`, `src/shared/domain`(errors.ts 제외) |
| B 고객 화면 | `app/(customer)`, `modules/menu`, `modules/cart`, `src/shared/ui`, `modules/loyalty/ui` |
| C 관리자·배포·발표 | `app/admin`, `app/api/admin`, `modules/admin-orders`, 배포, [demo-runbook](09-demo-runbook.md), Demo Reset 화면·API(RPC는 A) |

`errors.ts`는 각 모듈 구역의 담당이 자기 구역에 추가합니다.

영역 담당이 혼자 정합니다: A는 DB·API·결제(03·04 포함), B는 고객 화면·문구, C는 관리자·배포. 범위(01)는 소유자가 정합니다. 병합에 승인은 필요 없습니다. AI가 바꾸기 전에 묻는 하네스 경로는 [AGENTS.md](../AGENTS.md#세션-규칙)에, 민감 경로는 [CONTRIBUTING](../CONTRIBUTING.md#민감-경로-사람이-꼼꼼히-볼-곳)에 있습니다.

## 일정

| 때 | 할 일 |
| --- | --- |
| 1일 차 첫 2시간 | 3명이 [시작하기](../README.md#시작하기)을 끝내고 01·03·04와 공통 기반 PR(오류 코드·문구 포함)을 함께 읽어 고정. Supabase 클라우드 프로젝트, Vercel, 토스 테스트 키, 메일 발송 시험 |
| 1일 차 밤까지 | **유일한 필수 목표:** 운영 주소에서 테스트 결제 → 주문번호 발급 1회 |
| 2일 차 오전 | P0 완료 |
| 2일 차 오후 | P1 |
| 2일 차 밤 | 기능 고정, 동시 호출 테스트, 백업 영상 |
| 3일 차 정오까지 | 버그 수정만 |
| 3일 차 오후 | 폰 두 대 LTE 리허설 2회. 첫 리허설 시작부터 발표 종료까지 [시연 동결](../CONTRIBUTING.md#시연-동결)(`DEPLOY_ENABLED=false`) |

P1을 빼는 순서는 [01-mvp-scope](01-mvp-scope.md)에 있습니다.

## 관문

| 관문 | 시점 | 통과 조건 | 실패하면 |
| --- | --- | --- | --- |
| G1 | 1일 차 첫 2시간 | 기준 문서와 공통 기반 PR 확정, 3명 모두 `pnpm check` 통과, 첫 PR의 CI 초록 | 막힌 사람 환경부터 함께 해결. 기능 시작 보류 |
| G2 | 1일 차 밤 | 운영 주소 결제 → 주문번호 1회 | 2일 차 오전에 3명 모두 결제에 투입 |
| G3 | 2일 차 오전 | P0 E2E 한 경로(주문 → 준비 완료 → 고객 화면 전환) | P1을 순서대로 빼고 P0에 집중 |
| G4 | 2일 차 밤 | 기능 고정 | 미완성 기능은 플래그를 끄거나 화면에서 숨김. 이후 마이그레이션은 호환되는 추가만 |
| G5 | 3일 차 정오 | 이후 버그 수정만 | 새 기능은 버림 |

## 검토와 병합

민감 경로와 브랜치·PR·병합·마이그레이션·라벨 규칙은 [CONTRIBUTING.md](../CONTRIBUTING.md)에 있습니다. CODEOWNERS는 쓰지 않습니다.
