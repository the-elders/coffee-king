import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

const noServerAction = {
  selector: "ExpressionStatement[directive='use server']",
  message: "Server Action은 쓰지 않습니다. app/api의 Route Handler를 쓰세요. (AGENTS.md)",
};
const noClientPage = {
  selector: "ExpressionStatement[directive='use client']",
  message:
    "page·layout은 서버 컴포넌트입니다. 클라이언트 코드는 modules/*/ui에 둡니다. (AGENTS.md)",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", noServerAction] },
  },
  {
    files: ["src/**/server/**/*.{ts,tsx}", "src/**/server.ts", "src/app/api/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/errors"],
              importNames: ["ERROR_MESSAGES"],
              message: "서버는 고객용 문구를 만들지 않습니다. 오류 코드만 보냅니다. (AGENTS.md)",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/app/**/page.tsx", "src/app/**/layout.tsx"],
    rules: {
      "no-restricted-syntax": ["error", noServerAction, noClientPage],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/apiFetch"],
              message: "서버 컴포넌트는 모듈의 server.ts를 직접 부릅니다. (AGENTS.md)",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "next-env.d.ts",
    "test-results/**",
    "playwright-report/**",
    "src/shared/server/supabase/database.types.ts",
  ]),
]);
