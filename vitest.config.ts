import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": path("./src"), "server-only": path("./tests/stubs/empty.ts") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/scripts/**/*.test.ts"],
    testTimeout: 30_000,
  },
});
