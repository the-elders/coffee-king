# 협업·병합 규칙

브랜치, PR, 병합 규칙의 유일한 위치입니다. 담당과 일정은 [08-schedule-roles](docs/08-schedule-roles.md), AI 규칙은 [AGENTS.md](AGENTS.md)에 있습니다. 이 규칙은 어떤 도구를 쓰든, AI를 쓰지 않든 같습니다.

## 누가 무엇을 하나

- 커밋은 사람이나 AI가 합니다. **push, PR 생성, 병합은 사람만 합니다.**
- PR을 연 사람이 병합할 때까지 그 PR을 책임집니다. CI 실패와 리뷰 지적을 고치거나 고치게 합니다.

## 브랜치

`main`에서 만들고 `main`으로 합칩니다. `main`이 시연 환경입니다([ADR 0008](docs/adr/0008-single-environment.md)).

```
타입/요구사항ID-설명    feat/P0-03-order-create
타입/설명               chore/deps
```

- 타입: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `ci`
- 설명은 영문 소문자·숫자·`-`·`.`·`_`

## PR 제목

PR 제목이 그대로 squash 커밋 제목이 됩니다. **영어로 씁니다**(한글이 있으면 `pr-metadata`가 실패합니다).

```
타입(ID): summary        feat(P0-03): create guest order
타입(ID,ID): summary     feat(P0-05,P0-06): confirm payment
타입: summary            chore: update dependencies
```

- `feat`는 [요구사항 ID](docs/01-mvp-scope.md)가 있어야 합니다. 제목과 브랜치의 ID는 01에 등록된 것이어야 하고 서로 같아야 합니다.
- 제목의 ID는 이 PR이 끝낸 요구사항입니다. 일부만 구현했으면 제목 끝에 ` (partial)`을 붙입니다. 그러면 그 ID의 TODO 검사를 건너뜁니다.

## PR 본문

- [PR 템플릿](.github/pull_request_template.md)을 한국어로 채웁니다.
- 「실행 검토」에는 요구사항 ID마다 한 줄을 씁니다([형식](AGENTS.md#커밋-전-실행-검토)). `feat`·`fix`에서 비어 있으면 `pr-metadata`가 실패합니다. 동작이 없는 변경(docs, chore 등)은 "해당 없음"이라고 씁니다.

## 병합

- `main`에는 PR로만 넣습니다. squash 병합만 쓰고, 본문은 비웁니다.
- 모든 PR은 `ci-gate`와 `pr-metadata`가 통과하면 작성자가 합칩니다. 승인은 필요 없습니다. 하네스 경로를 바꾸는 PR도 같습니다.
- 리뷰 대화가 있으면 모두 해결한 뒤 합칩니다. 충돌은 늦게 합치는 사람이 풉니다.
- 요구사항 하나가 PR 하나입니다. 2~3시간마다 합칩니다. `main`이 깨지면 그것부터 고칩니다.

## 민감 경로 (사람이 꼼꼼히 볼 곳)

승인은 필요 없습니다. 바꾸면 PR 본문 「민감 경로」에 적고, 합치기 전에 작성자(사람)가 diff를 직접 읽습니다. 이 경로를 바꾼 PR에는 `보안` 라벨이 붙습니다.

- `src/modules/payment/`, `src/app/api/payments/`
- 취소·재확인 경로: `src/app/api/orders/*/cancel/`, `src/app/api/admin/orders/*/{cancel,recheck}/`
- `supabase/`(마이그레이션, RPC, RLS)
- `src/modules/auth/`, `src/app/api/admin/`, `src/proxy.ts`
- `src/shared/server/env.ts`(결제 어댑터 선택, 비밀값)

## 테스트와 TODO

- 구현하는 PR에 그 요구사항의 통과하는 테스트를 함께 넣습니다. 테스트를 미리 todo로 써 두지 않습니다.
- `.skip`·`.only`·`.todo`·`.fixme`, `xit`·`xdescribe`, pgTAP `todo()`·`skip()`은 금지입니다(`check`가 검사).
- 주석은 `TODO(P0-xx)`·`TODO(P1-xx)`만 허용합니다. ID는 01에 있어야 합니다. `FIXME`·`XXX`·`HACK`은 금지입니다.
- PR 제목에 있는 ID의 `TODO`가 남아 있으면 `pr-metadata`가 실패합니다.

## 마이그레이션

- A(백엔드)만 만듭니다. `supabase/migrations/`에 새 파일로만 추가합니다.
- 이미 합친 파일은 고치거나 지우거나 이름을 바꾸지 않습니다(`migration-guard`).
- G4(기능 고정) 전까지는 새 파일에서 `ALTER`와 `DROP FUNCTION`을 쓸 수 있습니다. G4 뒤에는 직전 배포 코드와 호환되는 추가만 합니다.
- 함수를 다시 만들면 `anon`·`authenticated`·`PUBLIC`의 `EXECUTE`를 다시 회수합니다.
- 바꾼 뒤에는 `pnpm db:types` 결과를 같은 PR에 커밋합니다.

## 배포

- Vercel의 Git 자동 배포는 끕니다(`vercel.json`).
- 배포는 `deploy.yml`만 합니다. 순서: `ci-gate` 통과 → `DEPLOY_ENABLED=true`일 때만 → `supabase db push` → `vercel deploy` → 운영 주소 확인.
- 운영(Vercel)에서는 fake 결제가 켜지지 않습니다([AGENTS.md](AGENTS.md#api와-오류)).

## 시연 동결

- 첫 리허설 시작부터 발표 끝까지 `DEPLOY_ENABLED=false`로 두고 `main`에 합치지 않습니다.
- 긴급 수정만 `fix/` 브랜치로 합칩니다. CI가 통과하면 작성자가 합칩니다. 그다음 `DEPLOY_ENABLED`를 잠시 켜서 배포하고 다시 끈 뒤, 리허설을 한 번 더 합니다.

## AI 흔적 금지

어떤 AI 도구로 개발하든 GitHub 기여자 목록, 커밋, PR에 AI를 남기지 않습니다. 코드의 책임은 커밋한 사람에게 있습니다.

- 커밋 메시지·PR 제목·본문·코드 주석에 다음을 넣지 않습니다. 사람 팀원의 `Co-authored-by`는 괜찮습니다.
  - AI 공동 작성자 줄(`Co-authored-by`)
  - AI 서명(도구 이름을 붙인 "Generated with …", 로봇 이모지)
  - AI 도구 이메일
- 커밋 작성자·커미터는 사람 본인 계정입니다. AI 봇 계정으로 커밋하거나 push하지 않습니다.
- 리뷰 제안은 "Commit suggestion" 버튼으로 커밋하지 않고 직접 반영합니다.
- squash 병합 화면에서 본문이 비었는지 확인합니다.
- 강제 장치: `commit-msg` 훅(`pnpm install`이 연결), CI `check`의 ai-trace(커밋)와 주석 검사(`pnpm check`에도 포함), `pr-metadata`, `.claude/settings.json`(Claude Code). 거절 패턴은 `.github/scripts/ai-trace-patterns.mjs`에만 둡니다.
- AI 도구의 공동 작성자·서명 자동 추가 설정은 끄고 씁니다.

## 보호 규칙

`main`에는 규칙 세트 `main-base` 하나가 걸려 있고 예외가 없습니다. 설정 원본은 `.github/rulesets/main-base.json`입니다.

- PR 필수, squash만, 필수 검사 `ci-gate`·`pr-metadata`, 리뷰 대화 해결, 강제 push·삭제 차단
- 승인 수 0. CODEOWNERS는 쓰지 않습니다.

## PR 라벨

`pr-labels` 워크플로가 바뀐 경로에 따라 라벨을 붙입니다. 경로 매핑은 [labeler.yml](.github/labeler.yml)에 있습니다. 필수 검사가 아니므로 실패해도 병합을 막지 않습니다. 라벨은 손으로 바꾸지 않습니다. 같은 저장소의 브랜치에서 온 PR만 라벨이 붙습니다. 포크 PR은 토큰이 읽기 전용이라 실패할 수 있습니다.

| 라벨 | 색 | 뜻 |
| --- | --- | --- |
| 프론트엔드 | 1d76db | 화면·UI 컴포넌트·스타일 |
| 백엔드 | 5319e7 | API·서버 코드·업무 규칙 |
| 데이터베이스 | 006b75 | 마이그레이션·RPC·RLS·seed |
| 보안 | b60205 | 민감 경로 |
| 인프라 | c5def5 | CI·스크립트·설정·하네스 |
| 배포 | fbca04 | 배포 설정과 절차 |
| 문서 | 0075ca | 문서 |
| 테스트 | bfd4f2 | 테스트 |
| 기능 | 0e8a16 | 새 기능(feat). 지금은 자동으로 붙지 않음 |
| 버그 | d73a4a | 오류 수정(fix). 지금은 자동으로 붙지 않음 |
| 리팩터링 | d4c5f9 | 동작을 바꾸지 않는 정리(refactor). 지금은 자동으로 붙지 않음 |

## 작업 폴더

AI 도구가 만드는 작업 폴더(worktree)는 원본 클론 밖에 둡니다. PR이 병합되면 지웁니다.
