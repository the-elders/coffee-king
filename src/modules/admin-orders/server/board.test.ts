import { describe, expect, it, vi } from "vitest";
import { adminBoardResponseSchema, orderStatusResponseSchema } from "../domain/board";
import {
  advanceAdminOrderStatus,
  extractOptionLabels,
  getAdminBoardOrders,
  type AdminBoardDeps,
  type RawBoardOrderRow,
  type RawOrderItemRow,
} from "./board";

const FIXED_NOW = new Date("2026-12-20T09:50:00.000Z");

const SAMPLE_ORDER: RawBoardOrderRow = {
  order_id: "ord_abc123",
  display_no: 7,
  order_status: "WAITING",
  payment_status: "PAID",
  total_amount: 5000,
  created_at: "2026-12-20T09:45:00+00:00",
  estimated_ready_at: null,
};

const SAMPLE_ITEMS: RawOrderItemRow[] = [
  {
    order_ref: "ord_abc123",
    menu_name: "아메리카노 (ICE)",
    quantity: 2,
    unit_price: 2500,
    subtotal: 5000,
    options: [{ option_id: "shot", label: "샷 추가", price: 500 }],
  },
];

function makeFakeDeps(overrides: Partial<AdminBoardDeps> = {}): AdminBoardDeps {
  return {
    listActiveOrders: vi.fn().mockResolvedValue([SAMPLE_ORDER]),
    listItemsForOrders: vi.fn().mockResolvedValue(SAMPLE_ITEMS),
    updateOrderStatus: vi.fn().mockResolvedValue({
      ...SAMPLE_ORDER,
      order_status: "PREPARING",
      estimated_ready_at: "2026-12-20T10:00:00+00:00",
    }),
    orderExists: vi.fn().mockResolvedValue(true),
    recordStatusTransition: vi.fn().mockResolvedValue(undefined),
    now: () => FIXED_NOW,
    ...overrides,
  };
}

describe("관리자 주문판 서버 모듈 (P0-14, P0-15)", () => {
  describe("extractOptionLabels", () => {
    it("객체 배열(label/name)과 문자열 배열에서 표시 이름만 뽑는다", () => {
      expect(
        extractOptionLabels([
          { option_id: "shot", label: "샷 추가", price: 500 },
          { name: "시럽 추가" },
          "  얼음 적게  ",
          { label: "   " },
          null,
        ]),
      ).toEqual(["샷 추가", "시럽 추가", "얼음 적게"]);
      expect(extractOptionLabels(null)).toEqual([]);
    });
  });

  describe("getAdminBoardOrders", () => {
    it("진행 중 주문이 없으면 항목 조회 없이 빈 배열을 돌려준다", async () => {
      const deps = makeFakeDeps({ listActiveOrders: vi.fn().mockResolvedValue([]) });
      const result = await getAdminBoardOrders(deps);
      expect(result).toEqual({ orders: [] });
      expect(deps.listItemsForOrders).not.toHaveBeenCalled();
    });

    it("진행 중 주문과 항목 스냅샷을 주문판 스키마 형식으로 조합한다", async () => {
      const deps = makeFakeDeps();
      const result = await getAdminBoardOrders(deps);
      expect(adminBoardResponseSchema.safeParse(result).success).toBe(true);
      expect(result).toEqual({
        orders: [
          {
            orderId: "ord_abc123",
            displayNo: 7,
            orderStatus: "WAITING",
            createdAt: "2026-12-20T09:45:00.000Z",
            estimatedReadyAt: null,
            items: [
              {
                menuName: "아메리카노 (ICE)",
                quantity: 2,
                options: ["샷 추가"],
              },
            ],
          },
        ],
      });
    });

    it("주문 번호나 상태가 깨진 행이 오면 INTERNAL_ERROR를 던진다", async () => {
      const deps = makeFakeDeps({
        listActiveOrders: vi.fn().mockResolvedValue([{ ...SAMPLE_ORDER, display_no: null }]),
      });
      await expect(getAdminBoardOrders(deps)).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });
  });

  describe("advanceAdminOrderStatus", () => {
    it("접수(WAITING → PREPARING) 시 예상 준비 시각을 계산해 조건부 UPDATE하고 로그를 남긴다", async () => {
      const deps = makeFakeDeps();
      const result = await advanceAdminOrderStatus(
        "ord_abc123",
        { status: "PREPARING", estimatedMinutes: 10 },
        deps,
      );

      expect(deps.updateOrderStatus).toHaveBeenCalledWith({
        orderId: "ord_abc123",
        expectedFrom: "WAITING",
        to: "PREPARING",
        estimatedReadyAt: "2026-12-20T10:00:00.000Z",
      });
      expect(deps.recordStatusTransition).toHaveBeenCalledWith({
        orderId: "ord_abc123",
        fromOrderStatus: "WAITING",
        toOrderStatus: "PREPARING",
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(orderStatusResponseSchema.safeParse(result.data).success).toBe(true);
        expect(result.data).toEqual({
          orderId: "ord_abc123",
          orderNumber: "007",
          displayNo: 7,
          orderStatus: "PREPARING",
          paymentStatus: "PAID",
          totalAmount: 5000,
          createdAt: "2026-12-20T09:45:00.000Z",
          estimatedReadyAt: "2026-12-20T10:00:00.000Z",
          items: [
            {
              name: "아메리카노 (ICE)",
              menuName: "아메리카노 (ICE)",
              quantity: 2,
              unitPrice: 2500,
              subtotal: 5000,
              options: ["샷 추가"],
            },
          ],
        });
      }
    });

    it("준비 완료(PREPARING → READY)와 수령 완료(READY → COMPLETED)는 기존 예상 시각을 덮어쓰지 않는다", async () => {
      const readyRow: RawBoardOrderRow = {
        ...SAMPLE_ORDER,
        order_status: "READY",
        estimated_ready_at: "2026-12-20T10:00:00+00:00",
      };
      const deps = makeFakeDeps({
        updateOrderStatus: vi.fn().mockResolvedValue(readyRow),
      });

      const result = await advanceAdminOrderStatus("ord_abc123", { status: "READY" }, deps);
      expect(deps.updateOrderStatus).toHaveBeenCalledWith({
        orderId: "ord_abc123",
        expectedFrom: "PREPARING",
        to: "READY",
        estimatedReadyAt: undefined,
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.orderStatus).toBe("READY");
        expect(result.data.estimatedReadyAt).toBe("2026-12-20T10:00:00.000Z");
      }
    });

    it("조건부 UPDATE가 0행이고 주문 자체가 없으면 NOT_FOUND를 돌려준다", async () => {
      const deps = makeFakeDeps({
        updateOrderStatus: vi.fn().mockResolvedValue(null),
        orderExists: vi.fn().mockResolvedValue(false),
      });

      const result = await advanceAdminOrderStatus("ord_missing", { status: "READY" }, deps);
      expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
      expect(deps.recordStatusTransition).not.toHaveBeenCalled();
    });

    it("조건부 UPDATE가 0행이고 주문이 존재하면(중복·단계 건너뛰기·취소 경합) INVALID_TRANSITION을 돌려준다", async () => {
      const deps = makeFakeDeps({
        updateOrderStatus: vi.fn().mockResolvedValue(null),
        orderExists: vi.fn().mockResolvedValue(true),
      });

      const result = await advanceAdminOrderStatus("ord_abc123", { status: "COMPLETED" }, deps);
      expect(result).toEqual({ ok: false, error: { code: "INVALID_TRANSITION" } });
      expect(deps.recordStatusTransition).not.toHaveBeenCalled();
    });
  });
});
