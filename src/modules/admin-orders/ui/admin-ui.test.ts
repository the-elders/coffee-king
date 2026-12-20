import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BoardOrder } from "../domain/board";
import { AdminBoardView } from "./AdminBoardView";
import { AdminLoginScreen } from "./AdminLoginScreen";
import { INITIAL_BOARD_STATE, type BoardState } from "./boardStore";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const noop = () => undefined;

function render(state: Partial<BoardState>) {
  return renderToStaticMarkup(
    createElement(AdminBoardView, {
      state: { ...INITIAL_BOARD_STATE, ...state },
      now: Date.parse("2026-12-20T00:05:00Z"),
      logoutError: null,
      loggingOut: false,
      onRetry: noop,
      onAdvance: noop,
      onLogout: noop,
    }),
  );
}

const order: BoardOrder = {
  orderId: "order-1",
  displayNo: 3,
  orderStatus: "WAITING",
  createdAt: "2026-12-20T00:00:00Z",
  estimatedReadyAt: null,
  items: [{ menuName: "카페라떼 (ICE)", quantity: 2, options: ["샷 추가"] }],
};

describe("관리자 화면", () => {
  it("로그인 화면은 비밀번호를 주소에 싣지 않는 폼이고 만료 안내를 보여 준다 (P0-13)", () => {
    const markup = renderToStaticMarkup(createElement(AdminLoginScreen, { sessionExpired: true }));
    expect(markup).toContain('method="post"');
    expect(markup).toContain('type="password"');
    expect(markup).toContain("다시 로그인해 주세요");
  });

  it("카드에 번호·경과 시간·옵션·예상 대기·접수 버튼을 보여 준다 (P0-14)", () => {
    const markup = render({ orders: [order] });
    for (const text of ["003", "5분 경과", "카페라떼 (ICE)", "샷 추가", "예상 대기"]) {
      expect(markup).toContain(text);
    }
    expect(markup).toContain('aria-label="003 접수"');
  });

  it("취소 처리 중 주문에는 다음 동작 버튼이 없다 (P0-14)", () => {
    const markup = render({ orders: [{ ...order, orderStatus: "CANCELLING" }] });
    expect(markup).toContain('data-status="CANCELLING"');
    expect(markup).not.toContain('aria-label="003');
  });

  it("처음 로딩, 빈 주문판, 오류, 끊김을 구분한다 (P0-14)", () => {
    expect(render({})).toContain("주문 불러오는 중");
    expect(render({ orders: [] })).toContain("새 주문이 없어요");
    expect(render({ loadError: "NOT_IMPLEMENTED" })).toContain("아직 준비 중");
    const stale = render({ orders: [order], loadError: "INTERNAL_ERROR" });
    expect(stale).toContain("업데이트가 끊겼어요");
    expect(stale).toContain('aria-label="003 접수"');
  });
});
