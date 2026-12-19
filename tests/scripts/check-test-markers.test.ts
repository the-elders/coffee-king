import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findTodos } from "../../.github/scripts/check-pr-metadata.mjs";
import { checkFile, checkRepo, requirementIds } from "../../.github/scripts/check-test-markers.mjs";

// 위반 예제는 조각으로 적는다. 그대로 적으면 이 파일이 검사에 걸린다.
const marker = "TO" + "DO";
const ids = requirementIds("| ID | 기능 |\n| --- | --- |\n| P0-03 | 주문 |\n");

describe("테스트 표시·주석 검사", () => {
  it.each([
    ["a.test.ts", "it." + "skip('x', () => {});"],
    ["a.test.ts", "describe." + "only('x', () => {});"],
    ["a.spec.ts", "test.describe." + "fixme('x');"],
    ["a.test.ts", "test." + "todo('x');"],
    ["a.test.ts", "xit" + "('x');"],
    ["a.sql", "select " + "skip('x', 1);"],
    ["a.sql", "select " + "todo('x', 1);"],
    ["a.ts", `// ${marker}: 나중에`],
    ["a.ts", `// ${marker}(P0-99) 없는 ID`],
    ["a.ts", "// FIX" + "ME"],
    ["a.ts", "// HA" + "CK"],
    ["a.ts", "// " + "X".repeat(3)],
  ])("실패: %s %s", (path, line) => {
    expect(checkFile(path, line, ids)).toHaveLength(1);
  });

  it.each([`// ${marker}(P0-03) 주문 생성`, "items.forEach((item) => skipList.push(item));"])(
    "통과: %s",
    (line) => {
      expect(checkFile("a.ts", line, ids)).toEqual([]);
    },
  );

  it("저장소를 훑어 새 파일까지 보고, 문서를 뺀 남은 표시를 찾는다", () => {
    const root = mkdtempSync(join(tmpdir(), "markers-"));
    try {
      const git = (...args: string[]) => execFileSync("git", args, { cwd: root });
      git("init", "-q");
      mkdirSync(join(root, "docs"));
      writeFileSync(join(root, "docs/01-mvp-scope.md"), "| P0-03 | 주문 |\n");
      writeFileSync(join(root, "docs/note.md"), `${marker}(P0-03)\n`);
      writeFileSync(join(root, "a.test.ts"), "it." + "skip('x');\n");
      expect(checkRepo(root)).toEqual([expect.stringContaining("a.test.ts:1")]);

      writeFileSync(join(root, "b.ts"), `// ${marker}(P0-03)\n`);
      git("add", "-A");
      expect(findTodos("P0-03", root)).toEqual([expect.stringContaining("b.ts:1")]);
      expect(findTodos("P0-04", root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
