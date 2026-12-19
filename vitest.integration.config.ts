import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

// 실제 로컬 DB를 쓴다. 먼저 `pnpm db:start`.
export default defineConfig({
  resolve: {
    alias: { "@": path("./src"), "server-only": path("./tests/stubs/empty.ts") },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    // 첫 통합 테스트가 들어오면 지운다.
    passWithNoTests: true,
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
