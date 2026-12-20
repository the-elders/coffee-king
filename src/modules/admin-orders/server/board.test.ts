import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BOARD_STATUSES,
  adminBoardResponseSchema,
  orderStatusResponseSchema,
} from "../domain/board";

const { getSupabaseAdminClientMock } = vi.hoisted(() => ({
  getSupabaseAdminClientMock: vi.fn(),
}));

vi.mock("@/shared/server/supabase/adminClient", () => ({
  getSupabaseAdminClient: getSupabaseAdminClientMock,
}));

import {
  advanceAdminOrderStatus,
  createAdminBoardDeps,
  extractOptionLabels,
  getAdminBoardOrders,
  orderIdParamSchema,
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
    listConfirmingOrders: vi.fn().mockResolvedValue([]),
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

afterEach(() => {
  getSupabaseAdminClientMock.mockReset();
});

describe("관리자 주문판 서버 모듈 (P0-14, P0-15)", () => {
  describe("orderIdParamSchema", () => {
    it("앞뒤 공백이 있거나 비어 있거나 64자를 넘으면 거절한다", () => {
      expect(orderIdParamSchema.safeParse("ord_abc123").success).toBe(true);
      expect(orderIdParamSchema.safeParse(" ord_abc123 ").success).toBe(false);
      expect(orderIdParamSchema.safeParse("   ").success).toBe(false);
      expect(orderIdParamSchema.safeParse("").success).toBe(false);
      expect(orderIdParamSchema.safeParse("a".repeat(65)).success).toBe(false);
    });
  });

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
      expect(result).toEqual({ orders: [], confirmingOrders: [] });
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
        confirmingOrders: [],
      });
    });

    it("결제 승인 확인 중(CONFIRMING) 주문은 주문번호 없이 confirmingOrders로 돌려준다 (P0-07)", async () => {
      const confirmingRow: RawBoardOrderRow = {
        order_id: "ord_confirming_1",
        display_no: null,
        order_status: null,
        payment_status: "CONFIRMING",
        total_amount: 3500,
        created_at: "2026-12-20T09:48:00+00:00",
        estimated_ready_at: null,
      };
      const confirmingItems: RawOrderItemRow[] = [
        {
          order_ref: "ord_confirming_1",
          menu_name: "말차라떼",
          quantity: 1,
          unit_price: 3500,
          subtotal: 3500,
          options: [],
        },
      ];
      const deps = makeFakeDeps({
        listActiveOrders: vi.fn().mockResolvedValue([]),
        listConfirmingOrders: vi.fn().mockResolvedValue([confirmingRow]),
        listItemsForOrders: vi.fn().mockResolvedValue(confirmingItems),
      });

      const result = await getAdminBoardOrders(deps);
      expect(adminBoardResponseSchema.safeParse(result).success).toBe(true);
      expect(result).toEqual({
        orders: [],
        confirmingOrders: [
          {
            orderId: "ord_confirming_1",
            totalAmount: 3500,
            createdAt: "2026-12-20T09:48:00.000Z",
            items: [{ menuName: "말차라떼", quantity: 1, options: [] }],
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

    it("갱신된 행의 상태 값이 계약 밖이면 INTERNAL_ERROR를 던진다", async () => {
      const deps = makeFakeDeps({
        updateOrderStatus: vi.fn().mockResolvedValue({ ...SAMPLE_ORDER, order_status: "UNKNOWN" }),
      });

      await expect(
        advanceAdminOrderStatus("ord_abc123", { status: "PREPARING", estimatedMinutes: 5 }, deps),
      ).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });
  });

  describe("createAdminBoardDeps", () => {
    it("listActiveOrders는 PAID와 진행 중 상태만 조회하고 DB 오류를 INTERNAL_ERROR로 바꾼다", async () => {
      const secondOrder = vi.fn().mockResolvedValue({ data: [SAMPLE_ORDER], error: null });
      const firstOrder = vi.fn().mockReturnValue({ order: secondOrder });
      const inFn = vi.fn().mockReturnValue({ order: firstOrder });
      const eq = vi.fn().mockReturnValue({ in: inFn });
      const select = vi.fn().mockReturnValue({ eq });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ select }) });

      const deps = createAdminBoardDeps();
      await expect(deps.listActiveOrders()).resolves.toEqual([SAMPLE_ORDER]);
      expect(eq).toHaveBeenCalledWith("payment_status", "PAID");
      expect(inFn).toHaveBeenCalledWith("order_status", [...BOARD_STATUSES]);

      secondOrder.mockResolvedValueOnce({ data: null, error: { code: "08006" } });
      await expect(deps.listActiveOrders()).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });

    it("listConfirmingOrders는 CONFIRMING 상태 주문만 조회하고 DB 오류를 INTERNAL_ERROR로 바꾼다", async () => {
      const confirmingRow: RawBoardOrderRow = {
        ...SAMPLE_ORDER,
        order_id: "ord_confirming_1",
        display_no: null,
        order_status: null,
        payment_status: "CONFIRMING",
      };
      const secondOrder = vi.fn().mockResolvedValue({ data: [confirmingRow], error: null });
      const firstOrder = vi.fn().mockReturnValue({ order: secondOrder });
      const eq = vi.fn().mockReturnValue({ order: firstOrder });
      const select = vi.fn().mockReturnValue({ eq });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ select }) });

      const deps = createAdminBoardDeps();
      await expect(deps.listConfirmingOrders()).resolves.toEqual([confirmingRow]);
      expect(eq).toHaveBeenCalledWith("payment_status", "CONFIRMING");

      secondOrder.mockResolvedValueOnce({ data: null, error: { code: "08006" } });
      await expect(deps.listConfirmingOrders()).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });

    it("listItemsForOrders는 빈 배열이면 DB를 부르지 않고, DB 오류는 INTERNAL_ERROR를 던진다", async () => {
      const deps = createAdminBoardDeps();
      await expect(deps.listItemsForOrders([])).resolves.toEqual([]);
      expect(getSupabaseAdminClientMock).not.toHaveBeenCalled();

      const secondOrder = vi.fn().mockResolvedValue({ data: null, error: { code: "XX000" } });
      const firstOrder = vi.fn().mockReturnValue({ order: secondOrder });
      const inFn = vi.fn().mockReturnValue({ order: firstOrder });
      const select = vi.fn().mockReturnValue({ in: inFn });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ select }) });

      await expect(deps.listItemsForOrders(["ord_abc123"])).rejects.toMatchObject({
        code: "INTERNAL_ERROR",
      });
    });

    it("updateOrderStatus는 order_id·payment_status·order_status 조건부 UPDATE를 실행하고 오류를 INTERNAL_ERROR로 바꾼다", async () => {
      const maybeSingle = vi
        .fn()
        .mockResolvedValue({ data: { ...SAMPLE_ORDER, order_status: "PREPARING" }, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eqStatus = vi.fn().mockReturnValue({ select });
      const eqPayment = vi.fn().mockReturnValue({ eq: eqStatus });
      const eqId = vi.fn().mockReturnValue({ eq: eqPayment });
      const update = vi.fn().mockReturnValue({ eq: eqId });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ update }) });

      const deps = createAdminBoardDeps();
      const updated = await deps.updateOrderStatus({
        orderId: "ord_abc123",
        expectedFrom: "WAITING",
        to: "PREPARING",
        estimatedReadyAt: "2026-12-20T10:00:00.000Z",
      });
      expect(updated?.order_status).toBe("PREPARING");
      expect(update).toHaveBeenCalledWith({
        order_status: "PREPARING",
        estimated_ready_at: "2026-12-20T10:00:00.000Z",
      });
      expect(eqId).toHaveBeenCalledWith("order_id", "ord_abc123");
      expect(eqPayment).toHaveBeenCalledWith("payment_status", "PAID");
      expect(eqStatus).toHaveBeenCalledWith("order_status", "WAITING");

      maybeSingle.mockResolvedValueOnce({ data: null, error: { code: "23514" } });
      await expect(
        deps.updateOrderStatus({
          orderId: "ord_abc123",
          expectedFrom: "WAITING",
          to: "PREPARING",
        }),
      ).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });

    it("orderExists는 행 존재 여부를 돌려주고 DB 오류를 INTERNAL_ERROR로 바꾼다", async () => {
      const maybeSingle = vi
        .fn()
        .mockResolvedValueOnce({ data: { order_id: "ord_abc123" }, error: null })
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: null, error: { code: "57014" } });
      const eq = vi.fn().mockReturnValue({ maybeSingle });
      const select = vi.fn().mockReturnValue({ eq });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ select }) });

      const deps = createAdminBoardDeps();
      await expect(deps.orderExists("ord_abc123")).resolves.toBe(true);
      await expect(deps.orderExists("ord_missing")).resolves.toBe(false);
      await expect(deps.orderExists("ord_err")).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });

    it("recordStatusTransition은 payment_logs에 전이를 남기고 실패 시 오류만 기록하고 던지지 않는다", async () => {
      const insert = vi
        .fn()
        .mockResolvedValueOnce({ error: null })
        .mockResolvedValueOnce({ error: { code: "23503" } });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ insert }) });
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

      const deps = createAdminBoardDeps();
      await deps.recordStatusTransition({
        orderId: "ord_abc123",
        fromOrderStatus: "WAITING",
        toOrderStatus: "PREPARING",
      });
      expect(insert).toHaveBeenCalledWith({
        order_ref: "ord_abc123",
        from_payment_status: "PAID",
        to_payment_status: "PAID",
        from_order_status: "WAITING",
        to_order_status: "PREPARING",
      });
      expect(errorSpy).not.toHaveBeenCalled();

      await deps.recordStatusTransition({
        orderId: "ord_abc123",
        fromOrderStatus: "PREPARING",
        toOrderStatus: "READY",
      });
      expect(errorSpy).toHaveBeenCalledWith({
        routeTemplate: "/api/admin/orders/[orderId]/status",
        code: "INTERNAL_ERROR",
        errorName: "PaymentLogInsertError",
        errorMessage: "23503",
      });
      errorSpy.mockRestore();
    });
  });
});
