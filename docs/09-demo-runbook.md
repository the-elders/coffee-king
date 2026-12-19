# 배포와 시연 절차

## 배포 (1일 차)

자동 배포는 [CONTRIBUTING 「배포」](../CONTRIBUTING.md#배포)를 따릅니다. 처음 켤 때는 Vercel 환경 변수, GitHub Secrets(`VERCEL_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`), Variables(`VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `SUPABASE_PROJECT_REF`, `PRODUCTION_URL`)를 넣은 뒤 `DEPLOY_ENABLED=true`로 둡니다. 아래는 최초 1회 수동 작업입니다. seed는 자동 배포에 포함되지 않습니다.

1. Supabase 클라우드 프로젝트를 만들고 마이그레이션을 올립니다.
   ```sh
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <ref>
   pnpm exec supabase db push --remote --include-seed
   ```
2. Vercel 프로젝트를 만들고 환경 변수를 넣습니다. 항목은 `.env.example`과 같습니다.
   - `APP_ORIGIN`은 운영 주소(`https://...`, 끝 슬래시 없음)
   - `PAYMENT_PROVIDER=toss`와 토스 **테스트** 키. Vercel에서는 `VERCEL` 환경 변수가 있어 `fake`가 켜지지 않습니다.
3. 토스 successUrl·failUrl은 **운영 주소**를 씁니다. 미리보기 주소는 `APP_ORIGIN`과 달라 승인이 403이 됩니다.

4. (권장) Vercel 프로젝트 → Firewall에서 `/api/orders`, `/api/payments/confirm`, `/api/orders/*/cancel`의 POST에 IP당 요청 제한 규칙을 둡니다. 요금제에 따라 규칙 수가 제한될 수 있습니다. 발표장은 여러 사람이 같은 IP를 쓸 수 있으니 넉넉하게(예: 1분 30회) 잡습니다.

GitHub 연동 없이 배포할 때(수동 배포):

```sh
pnpm exec supabase link --project-ref <ref>
pnpm exec supabase db push --remote --dry-run
pnpm exec supabase db push --remote
vercel deploy --prod --env APP_COMMIT_SHA=<SHA>
```

## 시연 태그와 롤백

기능 고정(G4) 배포가 확인되면 태그를 달고, Actions 요약의 배포 ID를 아래에 적습니다.

```sh
git tag demo-YYYYMMDD <배포된 커밋 SHA>
git push origin demo-YYYYMMDD
```

| 태그 | 커밋 SHA | Vercel 배포 ID |
| --- | --- | --- |
| | | |

- Vercel **Hobby는 직전 운영 배포로만** Instant Rollback이 됩니다. 시연 태그의 배포가 직전이 아니면 Deployments에서 그 배포를 Promote합니다.
- 롤백하면 운영 도메인 자동 연결이 꺼집니다. 이후 새 배포는 **Promote**해야 나갑니다. 이때 자동 배포의 운영 주소 확인은 SHA 불일치로 실패합니다.
- **DB는 되돌리지 않습니다.** 이전 앱이 새 스키마에서 동작하는지는 G4 이후 추가만 하는 [마이그레이션 규칙](../CONTRIBUTING.md#마이그레이션)에 기댑니다. G4 전 배포는 롤백하지 않고 앞으로 고칩니다. 시연 전에 확인합니다.

## 관리자 계정 만들기

1. Supabase 대시보드 → Authentication → Users → Add user(이메일·비밀번호 8자 이상, 자동 확인).
2. 만든 사용자의 UID를 복사해 SQL Editor에서 실행합니다.
   ```sql
   insert into public.admin_users (user_id) values ('<UID>');
   ```

로컬에서는 `supabase/config.toml`의 `[studio] enabled`를 잠시 `true`로 바꾸고 `pnpm db:stop && pnpm exec supabase start` 뒤 Studio(http://127.0.0.1:54323)에서 같은 절차를 따릅니다. 시연용 계정 비밀번호는 저장소에 적지 않습니다.

## 기능 플래그 바꾸기

P1 플래그는 Vercel 환경 변수입니다. 바꾼 뒤 재배포해야 반영됩니다. 동결 중이면 Vercel 대시보드에서 직전 배포를 Redeploy합니다(1~2분).

## 시연 초기화(Demo Reset)

관리자 화면 `/admin/demo-reset`에서 실행합니다. 주문·결제 시도·결제 로그·비회원 토큰·스탬프·쿠폰을 지우고 품절을 해제하고 당일 번호를 초기화합니다. 메뉴·옵션·관리자·회원 계정은 남습니다. 확인 중(`CONFIRMING`)·취소 처리 중 주문이 있으면 먼저 재확인합니다.

## 리허설 체크리스트

- [ ] 폰 두 대 모두 Wi-Fi를 끄고 LTE
- [ ] 손님 폰: QR 접속, "시연용(테스트 결제)" 표시
- [ ] 관리자 폰: 로그인, "알림 켜기" 시험음, 무음 모드 해제, 볼륨 확인
- [ ] 관리자 폰 화면 꺼짐 방지 확인(기기 자동 잠금도 끔)
- [ ] 주문 → 결제 → 주문번호 → 새 주문 알림 → 접수 → 준비 완료 → 손님 화면 전환·소리 → 수령 완료
- [ ] 결제 취소 → 장바구니 유지
- [ ] (P1-01) 접수 전 주문 취소 → 환불 완료 표시, 접수한 주문은 취소 거절
- [ ] 품절 전환 → 손님 화면 반영
- [ ] 시연 전 Demo Reset, [통과 기준](01-mvp-scope.md) 확인
- [ ] 백업 영상이 두 대의 기기에 저장돼 있음
- [ ] `DEPLOY_ENABLED=false` 확인(시연 동결)

## 장애 대응

| 상황 | 대응 |
| --- | --- |
| 발표장 Wi-Fi 불안정 | LTE·핫스팟으로 전환. 화면의 "다시 시도" |
| 토스 테스트 서버 장애 | 결제 창 단계까지 보여 주고 백업 영상으로 이어감. 배포에서는 `fake`가 켜지지 않음. 꼭 필요하면 노트북의 로컬 서버(`fake`)로 시연하고 그렇게 밝힘 |
| 배포 장애 | 배포는 Vercel(원 기획의 Render 대신). Vercel 장애면 백업 영상. 배포 문제면 직전 배포로 Rollback([시연 태그와 롤백](#시연-태그와-롤백)) |
| 소리가 안 남 | 화면 표시로 알림이 보임을 설명. "알림 켜기" 다시 누르기 |
| 승인이 "확인 중"에서 멈춤 | 관리자 "재확인" |
| 주문이 "취소 처리 중"에서 멈춤 | 관리자 "재확인". 토스가 거절한 경우 개발자센터에서 결제 상태를 확인하고 직접 환불한 뒤 "재확인" |

## 심사 예상 질문

| 질문 | 답 |
| --- | --- |
| 배민·카카오 주문과 뭐가 다른가 | 앱 설치·가입·입점 수수료 없이 QR 하나로 씁니다. 교내 한 매장의 흐름(쉬는 시간 선주문, 주문번호 수령)에 맞췄고 관리자 화면이 폰 한 대로 돌아갑니다 |
| 결제 중에 화면을 닫으면 | 서버가 "확인 중"으로 두고 토스 조회로 확정합니다. 재결제를 막아 이중 결제를 피합니다 |
| 금액을 조작하면 | 서버가 DB 가격으로 다시 계산하고, 다르면 토스를 부르지 않습니다 |
| 남의 주문을 볼 수 있나 | 주문별 난수 토큰이 쿠키에만 있고 DB에는 해시만 있습니다 |
| 동시에 눌러도 되나 | DB의 조건부 UPDATE·트랜잭션·고유 제약이 한 건만 통과시킵니다 |
| 왜 실시간 통신이 아닌가 | 5초 폴링과 탭 복귀 시 즉시 조회로 충분하고 끊김 처리가 단순합니다 |
| 쿠폰 사용은 | 동시 사용 시 이중 할인 위험이 있어 설계만 했습니다 |
| 실제로 운영하려면 | 사업자 결제 계약, 알림톡, 쿠폰 사용, 영업 시간 관리, 모니터링이 필요합니다 |
