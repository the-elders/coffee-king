// 마이그레이션은 새 파일 추가만 허용한다(CONTRIBUTING.md). 기준 커밋과 비교한다.
// 사용: node .github/scripts/check-migrations.mjs <base-sha>
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const DIR = "supabase/migrations";
const NAME = /^supabase\/migrations\/(\d{14})_[a-z0-9_]+\.sql$/;

/**
 * @param {string} nameStatus `git diff --no-renames --name-status` 출력
 * @param {string[]} baseFiles 기준 커밋에 있던 마이그레이션 경로
 * @returns {string[]} 문제 목록
 */
export function checkMigrations(nameStatus, baseFiles) {
  const latest =
    baseFiles
      .map((file) => NAME.exec(file)?.[1] ?? "")
      .sort()
      .at(-1) ?? "";
  const problems = [];
  const added = new Set();
  for (const line of nameStatus.split("\n").filter(Boolean)) {
    const [status, file] = line.split("\t");
    const version = NAME.exec(file)?.[1];
    if (status !== "A") {
      const action = status === "D" ? "삭제·이름 변경" : "수정";
      problems.push(`기존 마이그레이션 ${action}: ${file}. 새 파일로 고치세요.`);
    } else if (!version) {
      problems.push(`파일 이름은 <14자리 시각>_<설명>.sql이어야 합니다: ${file}`);
    } else if (version <= latest) {
      problems.push(`새 파일의 시각이 기존 마지막(${latest})보다 뒤여야 합니다: ${file}`);
    } else if (added.has(version)) {
      problems.push(`새 파일끼리 시각(${version})이 겹칩니다: ${file}`);
    }
    if (status === "A" && version) added.add(version);
  }
  return problems;
}

export function runCheck(base, cwd = process.cwd()) {
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
  // 저장소의 첫 push는 비교할 기준이 없다.
  if (/^0+$/.test(base)) return [];
  const mergeBase = git("merge-base", base, "HEAD").trim();
  const diff = git("diff", "--no-renames", "--name-status", mergeBase, "HEAD", "--", DIR);
  const baseFiles = git("ls-tree", "-r", "--name-only", mergeBase, "--", DIR)
    .split("\n")
    .filter(Boolean);
  return checkMigrations(diff, baseFiles);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const base = process.argv[2];
  if (!base) {
    console.error("기준 커밋이 필요합니다: node .github/scripts/check-migrations.mjs <base-sha>");
    process.exit(2);
  }
  const problems = runCheck(base);
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log("✓ 마이그레이션은 추가만 있습니다.");
}
