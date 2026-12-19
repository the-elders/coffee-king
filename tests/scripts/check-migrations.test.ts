import { describe, expect, it } from "vitest";
import { checkMigrations } from "../../.github/scripts/check-migrations.mjs";

const file = (name: string) => `supabase/migrations/${name}.sql`;
const base = [file("20260101000000_init")];

describe("migration-guard", () => {
  it("뒤 시각의 새 파일만 통과한다", () => {
    expect(checkMigrations(`A\t${file("20260102000000_next")}`, base)).toEqual([]);
  });

  it("같은 PR에서 더한 파일끼리 시각이 겹치면 실패한다", () => {
    const diff = `A\t${file("20260102000000_a")}\nA\t${file("20260102000000_b")}`;
    expect(checkMigrations(diff, base)).toEqual([expect.stringContaining("겹칩니다")]);
  });

  it.each([
    ["수정", `M\t${base[0]}`],
    ["삭제", `D\t${base[0]}`],
    ["앞 시각", `A\t${file("20250101000000_old")}`],
    ["이름 형식", `A\t${file("next")}`],
  ])("실패: %s", (_name, diff) => {
    expect(checkMigrations(diff, base)).toHaveLength(1);
  });
});
