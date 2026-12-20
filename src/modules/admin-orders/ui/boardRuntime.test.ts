import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminBoardStore, startBoardPolling } from "./boardRuntime";

let page: EventTarget & { visibilityState: string };
let fetchMock: ReturnType<typeof vi.fn>;

const ok = () => Response.json({ data: { orders: [] } });
const failure = (status: number, code: string) => Response.json({ error: { code } }, { status });
const seconds = (value: number) => vi.advanceTimersByTimeAsync(value * 1000);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  fetchMock = vi.fn().mockImplementation(async () => ok());
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", Object.assign(new EventTarget(), { setInterval, clearInterval }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function start() {
  const router = { replace: vi.fn() };
  const store = createAdminBoardStore(router);
  const stop = startBoardPolling(() => void store.refresh());
  return { router, store, stop };
}

describe("주문판 화면의 조회 (P0-14)", () => {
  it("바로 조회한 뒤 5초마다 조회하고, 멈추면 더 보내지 않는다", async () => {
    const { stop } = start();
    await seconds(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await seconds(10);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    stop();
    await seconds(10);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("숨은 동안 쉬고 다시 보이면 바로 조회한다", async () => {
    const { stop } = start();
    await seconds(0);
    page.visibilityState = "hidden";
    await seconds(20);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    await seconds(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    stop();
  });

  it("401 뒤에는 로그인 화면으로 보내고 조회를 멈춘다", async () => {
    fetchMock.mockImplementation(async () => failure(401, "UNAUTHENTICATED"));
    const { router, stop } = start();
    await seconds(20);
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/login?reason=session");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    stop();
  });

  it("끊기면 갱신 시각을 남기고 복구하면 바꾼다", async () => {
    const { store, stop } = start();
    await seconds(0);
    const first = store.getState().lastUpdatedAt;
    fetchMock.mockImplementation(async () => failure(500, "INTERNAL_ERROR"));
    await seconds(5);
    expect(store.getState()).toMatchObject({ loadError: "INTERNAL_ERROR", lastUpdatedAt: first });
    fetchMock.mockImplementation(async () => ok());
    await seconds(5);
    expect(store.getState().loadError).toBeNull();
    expect(store.getState().lastUpdatedAt).toBe((first ?? 0) + 10_000);
    stop();
  });
});
