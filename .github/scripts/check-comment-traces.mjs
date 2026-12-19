// 추적 중인 소스 파일의 주석에 AI 흔적이 없는지 본다(CONTRIBUTING.md). `pnpm check`와 CI가 부른다.
// 문자열은 보지 않으므로 테스트의 예제 데이터는 걸리지 않는다.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { findAiTraces } from "./ai-trace-patterns.mjs";

const SCRIPT = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const HASH =
  /(\.(ya?ml|sh|toml)|(^|\/)(\.githooks\/[^/]+|\.env\.example|\.gitignore|\.gitattributes|\.editorconfig|\.prettierignore))$/;
/** 패턴 파일은 흔적의 모양을 설명해야 하므로 뺀다. */
const EXEMPT = new Set([".github/scripts/ai-trace-patterns.mjs"]);

function scriptComments(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const comments = new Map();
  const visit = (node) => {
    for (const range of [
      ...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.end) ?? []),
    ]) {
      comments.set(range.pos, text.slice(range.pos, range.end));
    }
    node.getChildren(source).forEach(visit);
  };
  visit(source);
  return [...comments.values()];
}

/** 파일 종류별 주석. 다루지 않는 종류는 빈 배열이다. */
function commentsOf(path, text) {
  if (SCRIPT.test(path)) return scriptComments(path, text);
  if (path.endsWith(".sql")) return text.match(/--.*|\/\*[\s\S]*?\*\//g) ?? [];
  if (path.endsWith(".css")) return text.match(/\/\*[\s\S]*?\*\//g) ?? [];
  if (HASH.test(path)) return [...text.matchAll(/(?:^|\s)(#.*)/gm)].map((match) => match[1]);
  return [];
}

/** 파일 하나의 흔적 목록. */
export function checkComments(path, text) {
  if (EXEMPT.has(path)) return [];
  return commentsOf(path, text)
    .flatMap((comment) => comment.split(/\r?\n/))
    .map((line) => line.replace(/^[\s/*#-]+|\*\/\s*$/g, ""))
    .flatMap((line) => findAiTraces(line))
    .map((line) => `${path}: ${line.trim()}`);
}

export function checkRepo(cwd = process.cwd()) {
  return execFileSync("git", ["ls-files", "-z"], { cwd, encoding: "utf8" })
    .split("\0")
    .filter((path) => path && existsSync(`${cwd}/${path}`))
    .flatMap((path) => checkComments(path, readFileSync(`${cwd}/${path}`, "utf8")));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const problems = checkRepo();
  for (const problem of problems) console.error(`✗ 주석의 AI 흔적: ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log("✓ 주석에 AI 흔적 없음");
}
