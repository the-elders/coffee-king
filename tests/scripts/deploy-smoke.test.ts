import { describe, expect, it } from "vitest";
import { smoke } from "../../.github/scripts/deploy-smoke.mjs";

const run = (fetcher: () => Promise<Response>) =>
  smoke("https://order.example", "abc", { attempts: 2, delayMs: 0, fetcher });
const health =
  (commit: string, status = 200) =>
  () =>
    Promise.resolve(Response.json({ data: { ok: status === 200, commit } }, { status }));

describe("deploy smoke", () => {
  it("같은 SHA면 통과", async () => {
    expect(await run(health("abc"))).toEqual([]);
  });

  it("다른 SHA, 503, 요청 실패는 실패", async () => {
    expect(await run(health("old"))).toHaveLength(1);
    expect(await run(health("abc", 503))).toHaveLength(1);
    expect(await run(() => Promise.reject(new Error("offline")))).toEqual(["요청 실패: offline"]);
  });
});
