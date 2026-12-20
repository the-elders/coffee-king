/** 주문판의 조회·상태 변경 흐름. React를 몰라서 그대로 테스트한다. */
import type { ErrorCode } from "@/shared/domain/errors";
import type { Result } from "@/shared/domain/result";
import type {
  AdminBoardResponse,
  AdminCancelOrderRequest,
  AdvanceOrderRequest,
  BoardOrder,
  ConfirmingOrder,
  OrderStatusResponse,
  RecheckOrderResponse,
} from "../domain/board";
import { isAdminSessionError } from "./adminApi";

export interface BoardState {
  /** null이면 아직 한 번도 받지 못했다. */
  orders: BoardOrder[] | null;
  confirmingOrders: ConfirmingOrder[];
  lastUpdatedAt: number | null;
  loadError: ErrorCode | null;
  actionError: ErrorCode | null;
  /** 사용자가 누른 재시도가 끝나지 않았다. 자동 조회는 끊김 표시를 가리지 않는다. */
  retrying: boolean;
  pending: ReadonlySet<string>;
}

export interface BoardDependencies {
  fetchBoard: () => Promise<Result<AdminBoardResponse>>;
  advance: (orderId: string, request: AdvanceOrderRequest) => Promise<Result<OrderStatusResponse>>;
  recheck?: (orderId: string) => Promise<Result<RecheckOrderResponse>>;
  cancel?: (orderId: string, request: AdminCancelOrderRequest) => Promise<Result<unknown>>;
  onSessionLost: () => void;
  now?: () => number;
  onOrders?: (orders: readonly BoardOrder[]) => void;
}

export const INITIAL_BOARD_STATE: BoardState = {
  orders: null,
  confirmingOrders: [],
  lastUpdatedAt: null,
  loadError: null,
  actionError: null,
  retrying: false,
  pending: new Set(),
};

export function createBoardStore({
  fetchBoard,
  advance,
  recheck,
  cancel,
  onSessionLost,
  now = Date.now,
  onOrders,
}: BoardDependencies) {
  let state = INITIAL_BOARD_STATE;
  /** 진행 중인 조회. 조회는 한 번에 하나만 보낸다. */
  let inflight: Promise<void> | null = null;
  /** 상태 변경이 끝날 때마다 늘린다. 그 전에 보낸 조회 응답은 화면보다 오래된 것이라 버린다. */
  let epoch = 0;
  let sessionLost = false;
  const listeners = new Set<() => void>();

  function update(patch: Partial<BoardState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  function loseSession() {
    if (sessionLost) return;
    sessionLost = true;
    onSessionLost();
  }

  async function load() {
    const startedAt = epoch;
    let result: Result<AdminBoardResponse>;
    try {
      result = await fetchBoard();
    } catch {
      result = { ok: false, error: { code: "INTERNAL_ERROR" } };
    }
    if (startedAt !== epoch) return;
    if (result.ok) {
      onOrders?.(result.data.orders);
      update({
        orders: result.data.orders,
        confirmingOrders: result.data.confirmingOrders ?? [],
        lastUpdatedAt: now(),
        loadError: null,
      });
    } else if (isAdminSessionError(result.error.code)) {
      loseSession();
    } else {
      update({ loadError: result.error.code });
    }
  }

  function refresh(): Promise<void> {
    if (sessionLost) return Promise.resolve();
    inflight ??= load().finally(() => {
      inflight = null;
    });
    return inflight;
  }

  async function retry() {
    update({ retrying: true });
    try {
      await refresh();
    } finally {
      update({ retrying: false });
    }
  }

  /** 변경 뒤에 보낸 조회로 화면을 맞춘다. 이미 나간 조회는 끝나기를 기다린다. */
  async function refreshAfterChange() {
    await inflight;
    await refresh();
  }

  function release(orderId: string) {
    const pending = new Set(state.pending);
    pending.delete(orderId);
    update({ pending });
  }

  /** 서버가 돌려준 상태를 카드에 반영한다. 끝난 주문은 주문판에서 뺀다. */
  function applyResponse(response: OrderStatusResponse) {
    const { orderId, orderStatus, estimatedReadyAt } = response;
    const orders =
      state.orders?.flatMap((order) => {
        if (order.orderId !== orderId) return [order];
        if (orderStatus === "COMPLETED" || orderStatus === "CANCELLED") return [];
        return [
          {
            ...order,
            orderStatus,
            estimatedReadyAt:
              estimatedReadyAt === undefined ? order.estimatedReadyAt : estimatedReadyAt,
          },
        ];
      }) ?? null;
    update({ orders });
  }

  async function advanceOrder(orderId: string, request: AdvanceOrderRequest) {
    // 화면을 다시 그리기 전에 두 번 눌러도 요청은 하나만 나간다(P0-14).
    if (sessionLost || state.pending.has(orderId)) return;
    update({ pending: new Set(state.pending).add(orderId), actionError: null });
    const result = await advance(orderId, request);

    if (!result.ok && isAdminSessionError(result.error.code)) {
      loseSession();
      return;
    }
    epoch += 1;
    if (result.ok) {
      applyResponse(result.data);
      release(orderId);
      await refreshAfterChange();
    } else {
      update({ actionError: result.error.code });
      // 실패하면 서버 상태를 모르니 다시 읽을 때까지 버튼을 막아 둔다.
      await refreshAfterChange();
      release(orderId);
    }
  }

  async function recheckOrder(orderId: string) {
    if (!recheck || sessionLost || state.pending.has(orderId)) return;
    update({ pending: new Set(state.pending).add(orderId), actionError: null });
    const result = await recheck(orderId);

    if (!result.ok && isAdminSessionError(result.error.code)) {
      loseSession();
      return;
    }
    epoch += 1;
    if (!result.ok) {
      update({ actionError: result.error.code });
    }
    await refreshAfterChange();
    release(orderId);
  }

  async function cancelOrder(orderId: string, request: AdminCancelOrderRequest) {
    if (!cancel || sessionLost || state.pending.has(orderId)) return;
    update({ pending: new Set(state.pending).add(orderId), actionError: null });
    const result = await cancel(orderId, request);

    if (!result.ok && isAdminSessionError(result.error.code)) {
      loseSession();
      return;
    }
    epoch += 1;
    if (!result.ok) {
      update({ actionError: result.error.code });
    }
    await refreshAfterChange();
    release(orderId);
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    retry,
    advanceOrder,
    recheckOrder,
    cancelOrder,
  };
}
