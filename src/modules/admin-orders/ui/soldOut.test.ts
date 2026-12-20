import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAdminMenus, setSoldOut } from "./adminApi";
import { SoldOutUncertain } from "./SoldOutScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

afterEach(() => vi.unstubAllGlobals());

describe("품절 관리 API (P0-16)", () => {
  it("메뉴 목록과 품절 상태를 읽는다", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ data: { menus: [{ id: "1", name: "커피", soldOut: false }] } }),
        ),
    );
    expect(await getAdminMenus()).toEqual({
      ok: true,
      data: { menus: [{ id: "1", name: "커피", soldOut: false }] },
    });
  });

  it("변경 요청에 guard 헤더와 목표 상태를 보내고 서버 응답을 확인한다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ data: { id: "a/b", soldOut: true } }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await setSoldOut("a/b", true)).toEqual({ ok: true, data: { id: "a/b", soldOut: true } });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/menu/a%2Fb",
      expect.objectContaining({
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
        body: '{"soldOut":true}',
      }),
    );
  });

  it.each([{ id: "other", soldOut: true }, { id: "1", soldOut: false }, {}])(
    "요청과 다른 응답을 거부한다",
    async (data) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
      expect(await setSoldOut("1", true)).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
    },
  );
});

describe("품절 변경 결과 미확정 (P0-16)", () => {
  it("미확정 안내에 조회 후 재활성화 버튼을 제공하지 않는다", () => {
    const markup = renderToStaticMarkup(createElement(SoldOutUncertain, { menuName: "커피" }));
    expect(markup).toContain("커피의 변경 요청이 아직 처리 중일 수 있어요");
    expect(markup).not.toContain("다시 시도");
  });
});
