# 커피킹 모바일 오더

교내 카페 커피킹의 선주문 웹앱입니다(시연용, 테스트 결제). 문서는 [docs](docs/README.md)에 있습니다.

## 시작하기

Node.js 24, pnpm 12, Docker(로컬 DB용)가 필요합니다.

```sh
pnpm install        # commit-msg 훅도 연결됩니다
cp .env.example .env.local
pnpm check          # Docker 없이 돕니다
pnpm db:start       # 로컬 Supabase
pnpm dev            # http://localhost:3000
```

`.env.local`의 Supabase 값은 `pnpm exec supabase status -o env`로 확인합니다.

## AI 도구를 쓰면

AI 도구를 쓰면 [AGENTS.md](AGENTS.md)를 규칙 파일로 지정합니다. Claude Code(`CLAUDE.md`)와 Gemini CLI(`GEMINI.md`)는 이미 연결돼 있습니다.

브랜치·PR·병합 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)를 따릅니다.
