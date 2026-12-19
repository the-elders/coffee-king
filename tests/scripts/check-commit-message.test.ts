import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { isAiIdentity } from "../../.github/scripts/ai-trace-patterns.mjs";
import { checkCommitMessage, checkRange } from "../../.github/scripts/check-commit-message.mjs";

// 예제 흔적은 조각으로 적는다. 저장소의 파일에는 흔적을 글자 그대로 남기지 않는다.
const trailer = ["Co-authored", "by"].join("-");
const mail = (user: string, host: string) => [user, host].join("@");
const aiEmail = mail("noreply", "anthropic.com");
const aiTrailer = `${trailer}: Claude <${aiEmail}>`;

describe("AI 흔적 검사", () => {
  it.each([
    aiTrailer,
    `${trailer.toLowerCase()}: Claude <someone@example.com>`,
    `${trailer}: Cursor Agent <${mail("cursoragent", "cursor.com")}>`,
    `${trailer}: Codex <${mail("codex", "openai.com")}>`,
    `${trailer}: GitHub Copilot <someone@example.com>`,
    ["Generated with", "[Claude Code](https://claude.com/claude-code)"].join(" "),
    "\u{1F916} 자동 작성",
    `문의: ${aiEmail}`,
  ])("거절: %s", (line) => {
    expect(checkCommitMessage(`feat(P0-03): order\n\n${line}\n`)).toEqual([
      expect.stringContaining(line.trim()),
    ]);
  });

  it.each([
    "feat(P0-03): create guest order",
    "docs: Claude Code와 Cursor 사용 규칙",
    `${trailer}: Kim Minji <minji@example.com>`,
    `${trailer}: Claude Dupont <claude.dupont@example.com>`,
    `fix: x\n# ------------------------ >8 ------------------------\n+${aiTrailer}`,
  ])("통과: %s", (message) => {
    expect(checkCommitMessage(message)).toEqual([]);
  });

  it("작성자·커미터의 AI 계정을 가려낸다", () => {
    expect(isAiIdentity("Claude", aiEmail)).toBe(true);
    expect(isAiIdentity("GitHub", "noreply@github.com")).toBe(false);
  });

  const root = mkdtempSync(join(tmpdir(), "trace-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("실제 훅이 AI 트레일러 커밋을 거절하고, 범위 검사가 작성자와 메시지를 잡는다", () => {
    mkdirSync(join(root, ".github/scripts"), { recursive: true });
    for (const file of ["ai-trace-patterns.mjs", "check-commit-message.mjs"]) {
      cpSync(`.github/scripts/${file}`, join(root, ".github/scripts", file));
    }
    cpSync(".githooks/commit-msg", join(root, ".githooks/commit-msg"));
    chmodSync(join(root, ".githooks/commit-msg"), 0o755);

    const env = {
      ...process.env,
      GIT_AUTHOR_NAME: "t",
      GIT_AUTHOR_EMAIL: "t@example.com",
      GIT_COMMITTER_NAME: "t",
      GIT_COMMITTER_EMAIL: "t@example.com",
    };
    const git = (...args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8", env });
    const head = () =>
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
    git("init", "-q", "-b", "main");
    git("config", "core.hooksPath", ".githooks");
    writeFileSync(join(root, "a.txt"), "a\n");
    git("add", "-A");

    const rejected = git("commit", "-m", "chore: x", "-m", aiTrailer);
    expect(rejected.status).not.toBe(0);
    expect(rejected.stderr).toContain(aiTrailer);
    expect(git("commit", "-m", "chore: base").status).toBe(0);
    const base = head();

    // 훅이 없는 환경에서 만든 커밋은 CI의 범위 검사가 잡는다.
    git("config", "core.hooksPath", "no-hooks");
    git("commit", "--allow-empty", "-m", "fix: y", `--author=Claude <${aiEmail}>`);
    git("commit", "--allow-empty", "-m", "fix: z", "-m", aiTrailer);

    expect(checkRange(base, "HEAD", root)).toEqual([
      expect.stringContaining("메시지"),
      expect.stringContaining("작성자"),
    ]);
    expect(checkRange(head(), "HEAD", root)).toEqual([]);
    // 첫 push(0000…)는 전체 이력을 본다.
    expect(checkRange("0".repeat(40), "HEAD", root)).toHaveLength(2);
  });
});
