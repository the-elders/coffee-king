import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetDemo } from "./adminApi";
import { DemoResetScreen } from "./DemoResetScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
afterEach(() => vi.unstubAllGlobals());

describe("시연 초기화 화면 (P0-21)", () => {
  it("확인 대화에 삭제·유지 범위와 재확인 안내를 표시한다", () => {
    const markup = renderToStaticMarkup(createElement(DemoResetScreen));
    for (const text of [
      "주문과 항목",
      "결제 시도와 결제 로그",
      "비회원 토큰",
      "스탬프와 쿠폰",
      "품절",
      "당일 주문번호",
      "메뉴와 옵션",
      "관리자와 회원 계정",
      "먼저 재확인",
    ]) {
      expect(markup).toContain(text);
    }
    expect(markup).toContain("초기화 확인");
  });

  it("guard 헤더와 빈 JSON 본문을 보낸다", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: {} }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await resetDemo()).toEqual({ ok: true, data: {} });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/demo-reset",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
        body: "{}",
      }),
    );
  });

  it("잘못된 성공 응답과 네트워크 오류는 결과 미확인으로 처리한다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: { unexpected: true } }))
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await resetDemo()).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
    expect(await resetDemo()).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });
});
