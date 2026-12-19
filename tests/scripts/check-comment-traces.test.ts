import { describe, expect, it } from "vitest";
import { checkComments } from "../../.github/scripts/check-comment-traces.mjs";

// 위반 예제는 조각으로 적는다. 저장소의 파일에는 흔적을 글자 그대로 남기지 않는다.
const trailer = `${["Co-authored", "by"].join("-")}: Claude <${["noreply", "anthropic.com"].join("@")}>`;
const signature = ["Generated with", "Claude Code"].join(" ");

describe("주석의 AI 흔적 검사", () => {
  it.each([
    ["a.ts", `// ${trailer}`],
    ["a.ts", `const a = 1; // ${signature}`],
    ["a.tsx", `/**\n * ${trailer}\n */\nexport const a = 1;`],
    ["a.tsx", `const a = <p>{/* ${signature} */}</p>;`],
    ["a.mjs", `function f() {\n  // ${signature}\n}`],
    ["a.sql", `select 1; -- ${signature}`],
    ["a.css", `/* ${signature} */`],
    ["a.yml", `key: value # ${signature}`],
    [".githooks/commit-msg", `#!/bin/sh\n# ${trailer}`],
  ])("실패: %s %s", (path, text) => {
    expect(checkComments(path, text)).toHaveLength(1);
  });

  it.each([
    ["a.ts", `const example = "// ${signature}";`],
    ["a.ts", "// Claude Code와 Cursor 사용 규칙"],
    [".github/scripts/ai-trace-patterns.mjs", `// ${signature}`],
  ])("통과: %s %s", (path, text) => {
    expect(checkComments(path, text)).toEqual([]);
  });
});
