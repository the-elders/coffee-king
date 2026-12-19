import { describe, expect, it } from "vitest";
import { mutationHeaders } from "./mutation";

describe("mutationHeaders", () => {
  it("변경 요청에 필요한 Content-Type과 x-coffee-king 헤더를 돌려준다", () => {
    expect(mutationHeaders()).toEqual({
      "Content-Type": "application/json",
      "x-coffee-king": "1",
    });
  });
});
