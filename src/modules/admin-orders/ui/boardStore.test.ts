import { describe, expect, it, vi } from "vitest";
import type { Result } from "@/shared/domain/result";
import type {
  AdminBoardResponse,
  BoardOrder,
  BoardStatus,
  OrderStatusResponse,
} from "../domain/board";
import { createBoardStore } from "./boardStore";

const order = (orderStatus: BoardStatus): BoardOrder => ({
  orderId: "order-1",
  displayNo: 1,
  orderStatus,
  createdAt: "2026-12-20T00:00:00Z",
  estimatedReadyAt: null,
  items: [],
});

const board = (status: BoardStatus): Result<AdminBoardResponse> => ({
  ok: true,
  data: { orders: [order(status)] },
});

const changed = (orderStatus: OrderStatusResponse["orderStatus"]): Result<OrderStatusResponse> => ({
  ok: true,
  data: {
    orderId: "order-1",
    displayNo: 1,
    orderStatus,
    paymentStatus: "PAID",
    totalAmount: 0,
    items: [],
  },
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("주문판 흐름 (P0-14)", () => {
  it("같은 주문을 연달아 눌러도 요청은 한 번이고 끝나면 다시 누를 수 있다", async () => {
    const response = deferred<Result<OrderStatusResponse>>();
    const advance = vi.fn().mockReturnValue(response.promise);
    const store = createBoardStore({
      fetchBoard: vi.fn().mockResolvedValue(board("PREPARING")),
      advance,
      onSessionLost: vi.fn(),
    });

    const first = store.advanceOrder("order-1", { status: "READY" });
    const second = store.advanceOrder("order-1", { status: "READY" });
    expect(store.getState().pending.has("order-1")).toBe(true);
    response.resolve(changed("READY"));
    await Promise.all([first, second]);

    expect(advance).toHaveBeenCalledTimes(1);
    expect(store.getState().pending.size).toBe(0);
  });

  it("유효한 조회만 알림으로 전달하고 오래된 응답은 무시한다", async () => {
    const stale = deferred<Result<AdminBoardResponse>>();
    const onOrders = vi.fn();
    const store = createBoardStore({
      fetchBoard: vi
        .fn()
        .mockResolvedValueOnce(board("WAITING"))
        .mockReturnValueOnce(stale.promise)
        .mockResolvedValueOnce(board("PREPARING")),
      advance: vi.fn().mockResolvedValue(changed("PREPARING")),
      onSessionLost: vi.fn(),
      onOrders,
    });
    await store.refresh();
    const polling = store.refresh();
    const advancing = store.advanceOrder("order-1", { status: "PREPARING", estimatedMinutes: 5 });
    await Promise.resolve();
    stale.resolve(board("WAITING"));
    await Promise.all([polling, advancing]);
    expect(onOrders.mock.calls.map(([orders]) => orders[0].orderStatus)).toEqual([
      "WAITING",
      "PREPARING",
    ]);
  });

  it("변경 전에 보낸 늦은 조회 응답은 카드를 되돌리지 않는다", async () => {
    const stale = deferred<Result<AdminBoardResponse>>();
    const fetchBoard = vi
      .fn()
      .mockResolvedValueOnce(board("WAITING"))
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(board("PREPARING"));
    const store = createBoardStore({
      fetchBoard,
      advance: vi.fn().mockResolvedValue(changed("PREPARING")),
      onSessionLost: vi.fn(),
    });
    const seen: (string | undefined)[] = [];

    await store.refresh();
    const polling = store.refresh();
    const advancing = store.advanceOrder("order-1", { status: "PREPARING", estimatedMinutes: 5 });
    await Promise.resolve();
    store.subscribe(() => seen.push(store.getState().orders?.[0]?.orderStatus));
    stale.resolve(board("WAITING"));
    await Promise.all([polling, advancing]);

    expect(seen).not.toContain("WAITING");
    expect(fetchBoard).toHaveBeenCalledTimes(3);

    expect(store.getState().orders?.[0]?.orderStatus).toBe("PREPARING");
  });

  it("조회가 끊기면 마지막 주문과 갱신 시각을 남긴다", async () => {
    const store = createBoardStore({
      fetchBoard: vi
        .fn()
        .mockResolvedValueOnce(board("WAITING"))
        .mockResolvedValueOnce({ ok: false, error: { code: "INTERNAL_ERROR" } }),
      advance: vi.fn(),
      onSessionLost: vi.fn(),
      now: () => 1000,
    });

    await store.refresh();
    await store.refresh();

    expect(store.getState()).toMatchObject({ loadError: "INTERNAL_ERROR", lastUpdatedAt: 1000 });
    expect(store.getState().orders).toHaveLength(1);
  });

  it("거절된 변경은 오류를 남기고 최신 상태를 다시 읽는다", async () => {
    const store = createBoardStore({
      fetchBoard: vi.fn().mockResolvedValue(board("CANCELLING")),
      advance: vi.fn().mockResolvedValue({ ok: false, error: { code: "INVALID_TRANSITION" } }),
      onSessionLost: vi.fn(),
    });

    await store.advanceOrder("order-1", { status: "PREPARING", estimatedMinutes: 5 });

    expect(store.getState().actionError).toBe("INVALID_TRANSITION");
    expect(store.getState().orders?.[0]?.orderStatus).toBe("CANCELLING");
  });

  it("세션이 끊기면 로그인으로 한 번만 보내고 조회를 멈춘다", async () => {
    const fetchBoard = vi.fn().mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
    const onSessionLost = vi.fn();
    const store = createBoardStore({ fetchBoard, advance: vi.fn(), onSessionLost });

    await Promise.all([store.refresh(), store.refresh()]);
    await store.refresh();

    expect(onSessionLost).toHaveBeenCalledTimes(1);
    expect(fetchBoard).toHaveBeenCalledTimes(1);
  });

  it("요청한 상태가 아니라 서버가 돌려준 상태를 반영한다", async () => {
    const next = deferred<Result<AdminBoardResponse>>();
    const store = createBoardStore({
      fetchBoard: vi.fn().mockResolvedValueOnce(board("PREPARING")).mockReturnValue(next.promise),
      advance: vi.fn().mockResolvedValue(changed("CANCELLING")),
      onSessionLost: vi.fn(),
    });

    await store.refresh();
    const advancing = store.advanceOrder("order-1", { status: "READY" });
    await Promise.resolve();

    expect(store.getState().orders?.[0]?.orderStatus).toBe("CANCELLING");
    next.resolve(board("CANCELLING"));
    await advancing;
  });

  it("조회가 안 끝나면 겹쳐 보내지 않고, 실패·재시도·복구 뒤 재시도 중 표시를 푼다", async () => {
    const slow = deferred<Result<AdminBoardResponse>>();
    const fetchBoard = vi
      .fn()
      .mockReturnValueOnce(slow.promise)
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(board("WAITING"));
    const store = createBoardStore({ fetchBoard, advance: vi.fn(), onSessionLost: vi.fn() });

    const first = store.refresh();
    const second = store.refresh();
    expect(fetchBoard).toHaveBeenCalledTimes(1);
    slow.resolve({ ok: false, error: { code: "INTERNAL_ERROR" } });
    await Promise.all([first, second]);
    expect(store.getState()).toMatchObject({ loadError: "INTERNAL_ERROR", retrying: false });

    const retry = store.retry();
    expect(store.getState().retrying).toBe(true);
    await retry;
    expect(store.getState()).toMatchObject({ loadError: "INTERNAL_ERROR", retrying: false });

    await store.retry();
    expect(store.getState()).toMatchObject({ loadError: null, retrying: false });
    expect(store.getState().orders).toHaveLength(1);
  });

  it("재확인 중복 탭을 막고 완료 후 주문판을 다시 조회한다 (P0-07)", async () => {
    const response = deferred<Result<{ paymentStatus: "PAID"; orderNumber: string }>>();
    const recheck = vi.fn().mockReturnValue(response.promise);
    const fetchBoard = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        data: {
          orders: [],
          confirmingOrders: [
            {
              orderId: "ord_conf_1",
              totalAmount: 4500,
              createdAt: "2026-12-20T00:00:00Z",
              items: [],
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { orders: [order("WAITING")], confirmingOrders: [] },
      });

    const store = createBoardStore({
      fetchBoard,
      advance: vi.fn(),
      recheck,
      onSessionLost: vi.fn(),
    });

    await store.refresh();
    expect(store.getState().confirmingOrders).toHaveLength(1);

    const first = store.recheckOrder("ord_conf_1");
    const second = store.recheckOrder("ord_conf_1");
    expect(store.getState().pending.has("ord_conf_1")).toBe(true);
    response.resolve({ ok: true, data: { paymentStatus: "PAID", orderNumber: "001" } });
    await Promise.all([first, second]);

    expect(recheck).toHaveBeenCalledTimes(1);
    expect(store.getState().pending.size).toBe(0);
    expect(store.getState().confirmingOrders).toEqual([]);
    expect(store.getState().orders).toEqual([order("WAITING")]);
  });

  it("재확인 실패 시 actionError를 기록하고 세션 만료 시 로그인으로 보낸다 (P0-07)", async () => {
    const onSessionLost = vi.fn();
    const store = createBoardStore({
      fetchBoard: vi.fn().mockResolvedValue(board("CANCELLING")),
      advance: vi.fn(),
      recheck: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, error: { code: "NOT_IMPLEMENTED" } })
        .mockResolvedValueOnce({ ok: false, error: { code: "UNAUTHENTICATED" } }),
      onSessionLost,
    });

    await store.recheckOrder("order-1");
    expect(store.getState().actionError).toBe("NOT_IMPLEMENTED");
    expect(onSessionLost).not.toHaveBeenCalled();

    await store.recheckOrder("order-1");
    expect(onSessionLost).toHaveBeenCalledTimes(1);
  });

  it("거절·취소 중복 탭을 막고 완료 후 주문판을 다시 조회한다 (P1-01)", async () => {
    const response = deferred<Result<unknown>>();
    const cancel = vi.fn().mockReturnValue(response.promise);
    const fetchBoard = vi
      .fn()
      .mockResolvedValueOnce(board("WAITING"))
      .mockResolvedValueOnce(board("CANCELLING"));
    const store = createBoardStore({
      fetchBoard,
      advance: vi.fn(),
      cancel,
      onSessionLost: vi.fn(),
    });

    await store.refresh();
    const first = store.cancelOrder("order-1", { reason: "OUT_OF_STOCK" });
    const second = store.cancelOrder("order-1", { reason: "TOO_BUSY" });
    expect(store.getState().pending.has("order-1")).toBe(true);
    response.resolve({ ok: true, data: {} });
    await Promise.all([first, second]);

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledWith("order-1", { reason: "OUT_OF_STOCK" });
    expect(store.getState().pending.size).toBe(0);
    expect(store.getState().orders?.[0]?.orderStatus).toBe("CANCELLING");
  });

  it("거절·취소 실패 시 actionError를 기록하고 세션 만료 시 로그인으로 보낸다 (P1-01)", async () => {
    const onSessionLost = vi.fn();
    const store = createBoardStore({
      fetchBoard: vi.fn().mockResolvedValue(board("WAITING")),
      advance: vi.fn(),
      cancel: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, error: { code: "NOT_IMPLEMENTED" } })
        .mockResolvedValueOnce({ ok: false, error: { code: "FORBIDDEN" } }),
      onSessionLost,
    });

    await store.cancelOrder("order-1", { reason: "CLOSED" });
    expect(store.getState().actionError).toBe("NOT_IMPLEMENTED");
    expect(onSessionLost).not.toHaveBeenCalled();

    await store.cancelOrder("order-1", { reason: "OTHER" });
    expect(onSessionLost).toHaveBeenCalledTimes(1);
  });
});
