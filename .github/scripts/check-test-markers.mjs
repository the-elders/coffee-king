// 테스트 건너뛰기 표시와 금지 주석 검사(AGENTS.md 「금지」). `pnpm check`가 부른다.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SOURCE = /(\.(ts|tsx|js|jsx|mjs|cjs|sql|css|ya?ml|sh|toml)|(^|\/)\.githooks\/[^/]+)$/;
const SKIPPED = new Set(["pnpm-lock.yaml"]);

const JS_SKIP =
  /\b(it|test|describe|suite)(\.\w+)*\.(skip|only|todo|fixme)\b|\b(xit|xdescribe)\s*\(/;
const SQL_SKIP = /\b(todo|todo_start|skip)\s*\(/i;
// 낱말을 나눠 적어 이 파일이 자기 검사에 걸리지 않게 한다.
const BANNED = new RegExp(`\\b(${["FIX" + "ME", "X".repeat(3), "HA" + "CK"].join("|")})\\b`);
const MARKER = new RegExp(`\\bTO${"DO"}\\b(?:\\((P\\d-\\d{2})\\))?`, "g");

/** 01 문서의 표에 있는 요구사항 ID. */
export function requirementIds(scope) {
  return new Set([...scope.matchAll(/^\|\s*(P\d-\d{2})\s*\|/gm)].map((match) => match[1]));
}

/** 파일 하나의 문제 목록. */
export function checkFile(path, text, ids) {
  const skip = path.endsWith(".sql") ? SQL_SKIP : JS_SKIP;
  return text.split(/\r?\n/).flatMap((line, index) => {
    const where = `${path}:${index + 1}`;
    const problems = [];
    if (skip.test(line)) problems.push(`${where}: 테스트를 건너뛰는 표시가 있습니다`);
    if (BANNED.test(line)) problems.push(`${where}: 금지 주석(${BANNED.exec(line)[1]})`);
    for (const [, requirementId] of line.matchAll(MARKER)) {
      if (!ids.has(requirementId)) {
        problems.push(`${where}: TO${"DO"}에는 01의 요구사항 ID가 필요합니다`);
      }
    }
    return problems;
  });
}

/** 추적 중이거나 새로 만든(무시하지 않는) 소스 파일을 모두 본다. */
export function checkRepo(cwd = process.cwd()) {
  const ids = requirementIds(readFileSync(`${cwd}/docs/01-mvp-scope.md`, "utf8"));
  const files = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], {
    cwd,
    encoding: "utf8",
  });
  return files
    .split("\0")
    .filter((path) => SOURCE.test(path) && !SKIPPED.has(path) && existsSync(`${cwd}/${path}`))
    .flatMap((path) => checkFile(path, readFileSync(`${cwd}/${path}`, "utf8"), ids));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const problems = checkRepo();
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log("✓ 테스트 표시·주석 검사 통과");
}
