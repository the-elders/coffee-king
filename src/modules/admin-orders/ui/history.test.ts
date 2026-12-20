import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HistoryOrder } from "../domain/history";
import { getAdminHistory } from "./adminApi";
import { AdminHistoryScreen, AdminHistoryView } from "./AdminHistoryScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
afterEach(() => vi.unstubAllGlobals());

const ORDERS: HistoryOrder[] = [
  {
    orderId: "ord_done_1",
    displayNo: 3,
    orderStatus: "COMPLETED",
    totalAmount: 5000,
    cancelReason: null,
    createdAt: "2026-12-20T09:00:00.000Z",
    items: [{ menuName: "아메리카노 (HOT)", quantity: 2, options: ["샷 추가"] }],
  },
  {
    orderId: "ord_cancel_2",
    displayNo: 5,
    orderStatus: "CANCELLED",
    totalAmount: 3500,
    cancelReason: "OUT_OF_STOCK",
    createdAt: "2026-12-20T09:15:00.000Z",
    items: [{ menuName: "말차라떼", quantity: 1, options: [] }],
  },
];

describe("당일 완료·취소 목록 화면 (P1-03)", () => {
  it("초기 화면은 로딩 상태와 주문판 이동 링크를 표시한다", () => {
    const markup = renderToStaticMarkup(createElement(AdminHistoryScreen));
    expect(markup).toContain("당일 완료·취소");
    expect(markup).toContain("당일 목록을 불러오는 중");
    expect(markup).toContain('href="/admin"');
  });

  it("빈 목록일 때 오늘 완료·취소 없음 문구를 표시하고, 미로딩(null)일 때는 빈 문구를 띄우지 않는다", () => {
    const emptyMarkup = renderToStaticMarkup(
      createElement(AdminHistoryView, {
        orders: [],
        loading: false,
        error: null,
        filter: "ALL",
        onFilterChange: vi.fn(),
        onRefresh: vi.fn(),
      }),
    );
    expect(emptyMarkup).toContain("오늘 완료·취소 없음");

    const redirectingMarkup = renderToStaticMarkup(
      createElement(AdminHistoryView, {
        orders: null,
        loading: false,
        error: null,
        filter: "ALL",
        onFilterChange: vi.fn(),
        onRefresh: vi.fn(),
      }),
    );
    expect(redirectingMarkup).toContain("당일 목록을 불러오는 중");
    expect(redirectingMarkup).not.toContain("오늘 완료·취소 없음");
  });

  it("완료·취소 주문 카드에 주문번호·상태·금액·옵션·취소 사유를 표시하고 조회 전용으로 유지한다", () => {
    const markup = renderToStaticMarkup(
      createElement(AdminHistoryView, {
        orders: ORDERS,
        loading: false,
        error: null,
        filter: "ALL",
        onFilterChange: vi.fn(),
        onRefresh: vi.fn(),
      }),
    );
    for (const text of [
      "수령 완료 1건 · 취소 1건",
      "003",
      "005",
      "수령 완료",
      "취소·환불",
      "5,000원",
      "3,500원",
      "아메리카노 (HOT) × 2",
      "샷 추가",
      "취소 사유: 재료 소진",
    ]) {
      expect(markup).toContain(text);
    }
  });

  it("필터로 취소 주문만 골라 볼 수 있고 오류가 있으면 다시 시도 버튼을 보여 준다", () => {
    const cancelledOnly = renderToStaticMarkup(
      createElement(AdminHistoryView, {
        orders: ORDERS,
        loading: false,
        error: null,
        filter: "CANCELLED",
        onFilterChange: vi.fn(),
        onRefresh: vi.fn(),
      }),
    );
    expect(cancelledOnly).toContain("005");
    expect(cancelledOnly).not.toContain("003");

    const errored = renderToStaticMarkup(
      createElement(AdminHistoryView, {
        orders: null,
        loading: false,
        error: "NOT_IMPLEMENTED",
        filter: "ALL",
        onFilterChange: vi.fn(),
        onRefresh: vi.fn(),
      }),
    );
    expect(errored).toContain("당일 목록을 불러오지 못했어요");
    expect(errored).toContain("다시 시도");
  });

  it("getAdminHistory는 same-origin·no-store로 /api/admin/orders/history를 조회한다", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: { orders: ORDERS } }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getAdminHistory()).toEqual({ ok: true, data: { orders: ORDERS } });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/orders/history",
      expect.objectContaining({
        credentials: "same-origin",
        cache: "no-store",
      }),
    );
  });

  it("getAdminHistory는 501 스텁 응답과 잘못된 응답 모양을 오류로 돌려준다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: { code: "NOT_IMPLEMENTED", message: "P1-03" } }, { status: 501 }),
      )
      .mockResolvedValueOnce(Response.json({ data: { orders: "invalid" } }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getAdminHistory()).toEqual({
      ok: false,
      error: { code: "NOT_IMPLEMENTED", message: "P1-03" },
    });
    expect(await getAdminHistory()).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });
});
