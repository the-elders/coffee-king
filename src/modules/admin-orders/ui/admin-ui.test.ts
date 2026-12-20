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
      onRecheck: noop,
      onCancel: noop,
      onLogout: noop,
      onEnableSound: noop,
      onRetryWakeLock: noop,
      soundEnabled: false,
      soundError: false,
      enablingSound: false,
      wakeStatus: "active",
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
    expect(markup).toContain("1건");
    expect(markup).toContain("알림 켜기");
  });

  it("알림과 화면 꺼짐 방지 실패를 표시한다 (P0-15)", () => {
    const markup = renderToStaticMarkup(
      createElement(AdminBoardView, {
        state: { ...INITIAL_BOARD_STATE, orders: [order] },
        now: Date.parse("2026-12-20T00:05:00Z"),
        logoutError: null,
        loggingOut: false,
        soundEnabled: false,
        soundError: true,
        enablingSound: false,
        wakeStatus: "unavailable",
        onRetry: noop,
        onAdvance: noop,
        onLogout: noop,
        onEnableSound: noop,
        onRetryWakeLock: noop,
      }),
    );
    expect(markup).toContain("소리를 재생하지 못했어요");
    expect(markup).toContain("화면 꺼짐 방지를 사용할 수 없어요");
    expect(markup).toContain("다시 시도");
    expect(markup).toContain("접수 대기");
    expect(markup).toContain("1건");
  });

  it("취소 처리 중 주문에는 다음 동작 버튼이 없고 재확인 버튼만 있다 (P0-14, P0-07)", () => {
    const markup = render({ orders: [{ ...order, orderStatus: "CANCELLING" }] });
    expect(markup).toContain('data-status="CANCELLING"');
    expect(markup).not.toContain('aria-label="003');
    expect(markup).toContain('aria-label="취소 처리 중 003 재확인"');
  });

  it("승인 확인 중 주문은 주문번호 없이 카드와 재확인 버튼을 표시한다 (P0-07)", () => {
    const markup = render({
      orders: [],
      confirmingOrders: [
        {
          orderId: "ord_conf_1",
          totalAmount: 4500,
          createdAt: "2026-12-20T00:02:00Z",
          items: [{ menuName: "아메리카노 (HOT)", quantity: 1, options: ["샷 추가"] }],
        },
      ],
    });
    expect(markup).toContain('data-status="CONFIRMING"');
    expect(markup).toContain("승인 확인 중");
    expect(markup).toContain("번호 미발급");
    expect(markup).toContain("4,500원");
    expect(markup).toContain('aria-label="결제 승인 확인 중 ord_conf_1 재확인"');
    expect(markup).not.toContain("새 주문이 없어요");
  });

  it("진행 중 주문 카드에 거절·취소 버튼과 사유 선택 대화를 표시하고 취소 처리 중에는 거절·취소 버튼이 없다 (P1-01)", () => {
    const waitingMarkup = render({ orders: [order] });
    expect(waitingMarkup).toContain('aria-label="거절·취소 003"');
    for (const text of [
      "결제 금액 전액 환불로 취소되며 되돌릴 수 없습니다.",
      "재료 소진",
      "주문량 초과",
      "영업 종료",
      "기타",
      "거절·취소 확정",
    ]) {
      expect(waitingMarkup).toContain(text);
    }

    const cancellingMarkup = render({ orders: [{ ...order, orderStatus: "CANCELLING" }] });
    expect(cancellingMarkup).not.toContain('aria-label="거절·취소 003"');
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
