/** 주문판을 API·라우터·브라우저에 잇는다. 화면 없이 테스트할 수 있게 컴포넌트에서 뺐다. */
import { advanceOrder, cancelAdminOrder, getAdminBoard, recheckOrder } from "./adminApi";
import type { BoardOrder } from "../domain/board";
import { createBoardStore } from "./boardStore";

export const POLL_MS = 5_000;

export function createAdminBoardStore(
  router: { replace: (href: string) => void },
  onOrders?: (orders: readonly BoardOrder[]) => void,
) {
  return createBoardStore({
    fetchBoard: getAdminBoard,
    onOrders,
    advance: advanceOrder,
    recheck: recheckOrder,
    cancel: cancelAdminOrder,
    onSessionLost: () => router.replace("/admin/login?reason=session"),
  });
}

/** 보이는 동안 5초마다, 그리고 탭이 다시 보이거나 포커스를 받으면 바로 조회한다. */
export function startBoardPolling(poll: () => void): () => void {
  const pollIfVisible = () => {
    if (document.visibilityState === "visible") poll();
  };
  pollIfVisible();
  const timer = window.setInterval(pollIfVisible, POLL_MS);
  window.addEventListener("focus", pollIfVisible);
  document.addEventListener("visibilitychange", pollIfVisible);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", pollIfVisible);
    document.removeEventListener("visibilitychange", pollIfVisible);
  };
}
