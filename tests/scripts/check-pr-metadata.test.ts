import { describe, expect, it } from "vitest";
import { checkPrMetadata } from "../../.github/scripts/check-pr-metadata.mjs";

const review = (text: string) => `## 요구사항 ID\nP0-03\n## 실행 검토\n${text}\n## 확인\n`;
const done = review("[P0-03] pnpm dev → POST /api/orders → 200 (일치)");
const none = (): string[] => [];
const check = (title: string, headRef: string, body = done, todos = none) =>
  checkPrMetadata({ title, headRef, body }, todos);

describe("pr-metadata", () => {
  it.each([
    ["feat(P0-03): create guest order", "feat/P0-03-order-create", done],
    ["feat(P0-05,P0-06): confirm", "feat/P0-05-confirm", review("[P0-05] a → b\n- [P0-06] c")],
    ["chore: update dependencies", "chore/deps", ""],
    ["docs: add note", "docs/test-pr-flow", review("해당 없음")],
  ])("통과: %s", (title, headRef, body) => {
    expect(check(title, headRef, body)).toEqual([]);
  });

  it.each([
    ["한글 제목", "chore: 의존성 갱신", "chore/deps", "영어"],
    ["형식 오류", "update dependencies", "chore/deps", "형식"],
    ["ID 없는 feat", "feat: order", "feat/order", "요구사항 ID가 필요"],
    ["브랜치 형식", "chore: x", "wip", "브랜치 이름"],
    ["ID 불일치", "feat(P0-03): x", "feat/P0-04-x", "다릅니다"],
    ["브랜치에 ID 없음", "feat(P0-03): x", "feat/order", "다릅니다"],
  ])("실패: %s", (_name, title, headRef, message) => {
    expect(check(title, headRef)).toContainEqual(expect.stringContaining(message));
  });

  it.each([
    ["절이 없음", "## 확인"],
    ["비어 있음", review("")],
    ["안내 주석만", review("<!-- ID마다 한 줄: [P0-03] 띄운 방법 -->")],
    ["해당 없음", review("해당 없음")],
    ["다른 ID", review("[P0-04] a → b")],
  ])("실패: 실행 검토 %s", (_name, body) => {
    expect(check("feat(P0-03): x", "feat/P0-03-x", body)).toContainEqual(
      expect.stringContaining("실행 검토"),
    );
  });

  it("제목과 브랜치가 같아도 01에 없는 ID는 거절한다", () => {
    const body = review("[P0-99] a → b");
    expect(check("feat(P0-99): x", "feat/P0-99-x", body)).toEqual([
      expect.stringContaining("없는 요구사항 ID"),
    ]);
  });

  it("ID 없는 fix도 실행 검토를 비울 수 없다", () => {
    expect(check("fix: x", "fix/x", review("해당 없음"))).toHaveLength(1);
    expect(check("fix: x", "fix/x", review("pnpm dev → / → 200"))).toEqual([]);
  });

  it("제목 ID의 표시가 남으면 실패하고, partial이면 건너뛴다", () => {
    const left = () => ["src/a.ts:1: 남음"];
    expect(check("feat(P0-03): x", "feat/P0-03-x", done, left)).toEqual([
      expect.stringContaining("src/a.ts:1"),
    ]);
    expect(check("feat(P0-03): x (partial)", "feat/P0-03-x", done, left)).toEqual([]);
  });

  it("본문의 AI 흔적을 거절한다", () => {
    const body = `${done}\n${["Co-authored", "by"].join("-")}: Claude <x@example.com>`;
    expect(check("chore: x", "chore/x", body)).toEqual([expect.stringContaining("AI")]);
  });
});
