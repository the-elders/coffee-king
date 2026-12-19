// 커밋의 AI 흔적 검사. 규칙은 CONTRIBUTING.md, 패턴은 ai-trace-patterns.mjs.
//   node .github/scripts/check-commit-message.mjs <커밋 메시지 파일>     commit-msg 훅
//   node .github/scripts/check-commit-message.mjs --range <base> <head>  CI
// PR 제목·본문은 check-pr-metadata.mjs가 본다.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { findAiTraces, isAiIdentity } from "./ai-trace-patterns.mjs";

/** `git commit -v`가 붙이는 diff는 메시지가 아니다. */
const SCISSORS = /^# -+ >8 -+$/m;

function checkText(where, text) {
  return findAiTraces(text).map((line) => `${where}: ${line.trim()}`);
}

function checkIdentity(where, name, email) {
  return isAiIdentity(name, email) ? [`${where}: ${name} <${email}>`] : [];
}

export function checkCommitMessage(text) {
  return checkText("커밋 메시지", text.split(SCISSORS)[0]);
}

/** base..head의 메시지·작성자·커미터. base가 없으면(첫 push 등) head의 전체 이력을 본다. */
export function checkRange(base, head, cwd = process.cwd()) {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  let range = head;
  if (base && !/^0+$/.test(base)) {
    try {
      git("cat-file", "-e", `${base}^{commit}`);
      range = `${base}..${head}`;
    } catch {
      range = head;
    }
  }
  const format = "--format=%h%x00%an%x00%ae%x00%cn%x00%ce%x00%B";
  const fields = git("log", "-z", format, range, "--").split("\0");
  const problems = [];
  for (let i = 0; i + 5 < fields.length; i += 6) {
    const [sha, authorName, authorEmail, committerName, committerEmail, body] = fields.slice(i);
    problems.push(
      ...checkIdentity(`${sha} 작성자`, authorName, authorEmail),
      ...checkIdentity(`${sha} 커미터`, committerName, committerEmail),
      ...checkText(`${sha} 메시지`, body),
    );
  }
  return problems;
}

/** 훅에서 지금 만들려는 커밋의 작성자·커미터. */
function currentIdentities() {
  return ["AUTHOR", "COMMITTER"].flatMap((role) => {
    const ident = execFileSync("git", ["var", `GIT_${role}_IDENT`], { encoding: "utf8" });
    const [, name = "", email = ""] = /^(.*?) <(.*?)>/.exec(ident) ?? [];
    return checkIdentity(role === "AUTHOR" ? "작성자" : "커미터", name, email);
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [first, base, head] = process.argv.slice(2);
  let problems;
  if (first === "--range" && head) {
    problems = checkRange(base, head);
  } else if (first && first !== "--range") {
    problems = [...currentIdentities(), ...checkCommitMessage(readFileSync(first, "utf8"))];
  } else {
    console.error("사용법: check-commit-message.mjs <메시지 파일> | --range <base> <head>");
    process.exit(2);
  }
  if (problems.length > 0) {
    console.error("✗ AI 도구의 흔적이 있습니다. 지우세요(CONTRIBUTING.md 「AI 흔적 금지」).");
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log("✓ AI 흔적 없음");
}
