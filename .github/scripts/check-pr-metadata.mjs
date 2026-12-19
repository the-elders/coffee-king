// 필수 검사 pr-metadata. 제목(= squash 커밋 제목), 브랜치, 본문. 규칙은 CONTRIBUTING.md.
// CI에서는 PR_TITLE, PR_HEAD_REF, PR_BODY env로 받는다(셸 명령에 끼워 넣지 않는다).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { findAiTraces } from "./ai-trace-patterns.mjs";
import { requirementIds } from "./check-test-markers.mjs";

const TYPES = ["feat", "fix", "chore", "docs", "test", "refactor", "ci"];
const PARTIAL = " (partial)";

const type = TYPES.join("|");
const id = "P\\d-\\d{2}";
const titlePattern = new RegExp(`^(${type})(?:\\((${id}(?:, ?${id})*)\\))?: \\S.*$`);
const branchPattern = new RegExp(
  `^(?:${type})/(?:(${id})(?:-[a-z0-9._-]+)?|[a-z0-9][a-z0-9._-]*)$`,
);

/** 「실행 검토」 절의 내용. 안내 주석은 뺀다. */
function runReview(body) {
  const lines = body.replace(/<!--[\s\S]*?-->/g, "").split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s*실행 검토\s*$/.test(line));
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  return rest.slice(0, end < 0 ? rest.length : end).filter((line) => line.trim() !== "");
}

/** 추적 중인 파일에서 그 ID의 남은 표시 위치. 문서는 뺀다. */
export function findTodos(requirementId, cwd = process.cwd()) {
  const marker = `TO${"DO"}(${requirementId})`;
  try {
    return execFileSync("git", ["grep", "-n", "-F", marker, "--", ".", ":(exclude)*.md"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
      .split("\n")
      .filter(Boolean);
  } catch (error) {
    // git grep은 일치가 없으면 1로 끝난다.
    if (error.status === 1) return [];
    throw error;
  }
}

const registeredIds = () => requirementIds(readFileSync("docs/01-mvp-scope.md", "utf8"));

/** 문제 목록을 돌려준다. 빈 배열이면 통과. */
export function checkPrMetadata(
  { title, headRef, body = "" },
  todos = findTodos,
  ids = registeredIds(),
) {
  const problems = [];
  if (/\p{Script=Hangul}/u.test(title)) problems.push("PR 제목은 영어로 씁니다(한글 금지).");

  const titleMatch = titlePattern.exec(title);
  const titleType = titleMatch?.[1];
  const titleIds = titleMatch?.[2]?.split(/, ?/) ?? [];
  if (!titleMatch) {
    problems.push(`PR 제목은 "타입(ID): summary" 형식이어야 합니다. 타입: ${TYPES.join(", ")}`);
  } else if (titleType === "feat" && titleIds.length === 0) {
    problems.push('feat는 요구사항 ID가 필요합니다. 예: "feat(P0-03): create guest order"');
  }

  for (const requirementId of titleIds.filter((value) => !ids.has(value))) {
    problems.push(`${requirementId}는 docs/01-mvp-scope.md에 없는 요구사항 ID입니다.`);
  }

  const branchMatch = branchPattern.exec(headRef);
  if (!branchMatch) {
    problems.push(`브랜치 이름은 "타입/설명" 또는 "타입/ID-설명"이어야 합니다: ${headRef}`);
  } else if (titleMatch) {
    const branchId = branchMatch[1];
    if ((branchId || titleIds.length > 0) && !titleIds.includes(branchId)) {
      problems.push(
        `브랜치의 ID(${branchId ?? "없음"})와 제목의 ID(${titleIds.join(", ") || "없음"})가 다릅니다.`,
      );
    }
  }

  for (const line of findAiTraces(`${title}\n${body}`)) {
    problems.push(`AI 도구의 흔적: ${line.trim()}`);
  }

  if (titleType === "feat" || titleType === "fix") {
    const review = runReview(body);
    if (review.length === 0 || (titleIds.length === 0 && review.join("").trim() === "해당 없음")) {
      problems.push("PR 본문의 「실행 검토」가 비어 있습니다.");
    } else {
      for (const requirementId of titleIds) {
        const entry = new RegExp(`^[\\s>*\`-]*\\[${requirementId}\\]\\s*\\S`);
        if (!review.some((line) => entry.test(line))) {
          problems.push(`「실행 검토」에 [${requirementId}] 줄이 없습니다.`);
        }
      }
    }
  }

  if (!title.endsWith(PARTIAL)) {
    for (const requirementId of titleIds) {
      for (const hit of todos(requirementId)) {
        problems.push(`제목의 ${requirementId}에 TO${"DO"}가 남아 있습니다: ${hit}`);
      }
    }
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { PR_TITLE: title, PR_HEAD_REF: headRef, PR_BODY: body = "" } = process.env;
  if (!title || !headRef) {
    console.error("PR_TITLE과 PR_HEAD_REF env가 필요합니다.");
    process.exit(2);
  }
  const problems = checkPrMetadata({ title, headRef, body });
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log("✓ PR 제목·브랜치·본문이 규칙에 맞습니다.");
}
