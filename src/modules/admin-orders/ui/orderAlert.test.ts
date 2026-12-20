import { afterEach, describe, expect, it, vi } from "vitest";
import type { BoardOrder } from "../domain/board";
import { createOrderAlert } from "./orderAlert";

const order = (
  orderId: string,
  orderStatus: BoardOrder["orderStatus"] = "WAITING",
): BoardOrder => ({
  orderId,
  orderStatus,
  displayNo: 1,
  createdAt: "2026-12-20T00:00:00Z",
  estimatedReadyAt: null,
  items: [],
});

function audioMock() {
  const starts: number[] = [];
  const parameter = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
  const audio = {
    state: "running",
    currentTime: 1,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
    createGain: () => ({ gain: parameter, connect: vi.fn() }),
    createOscillator: () => ({
      type: "",
      frequency: parameter,
      connect: vi.fn(),
      start: (time: number) => starts.push(time),
      stop: vi.fn(),
    }),
  };
  vi.stubGlobal(
    "AudioContext",
    vi.fn(function () {
      return audio;
    }),
  );
  return { audio, starts };
}

afterEach(() => vi.unstubAllGlobals());

describe("새 주문 알림 (P0-15)", () => {
  it("첫 조회는 기준이고 새 대기 주문마다 한 번 울리며 다시 나타나도 반복하지 않는다", async () => {
    const { starts } = audioMock();
    const alert = createOrderAlert(vi.fn());
    expect(await alert.enable()).toBe(true);
    alert.observe([order("old")]);
    expect(starts).toHaveLength(1);
    alert.observe([order("old"), order("new1"), order("new2"), order("cancel", "CANCELLING")]);
    expect(starts).toHaveLength(3);
    expect(starts[2]).toBeGreaterThan(starts[1] ?? 0);
    alert.observe([]);
    alert.observe([order("old"), order("new1"), order("new2")]);
    expect(starts).toHaveLength(3);
  });

  it("알림을 켜기 전에 본 주문은 나중에 소급해서 울리지 않는다", async () => {
    const { starts } = audioMock();
    const alert = createOrderAlert(vi.fn());
    alert.observe([]);
    alert.observe([order("one")]);
    await alert.enable();
    alert.observe([order("one")]);
    expect(starts).toHaveLength(1);
  });

  it("오디오를 열지 못하면 실패로 표시하고 다시 시도할 수 있다", async () => {
    const { audio } = audioMock();
    audio.resume.mockRejectedValueOnce(new Error("blocked"));
    const alert = createOrderAlert(vi.fn());
    expect(await alert.enable()).toBe(false);
    expect(await alert.enable()).toBe(true);
  });

  it("재생 불가 상태에서 새 주문이 오면 소리 끊김을 알린다", async () => {
    const { audio } = audioMock();
    const failed = vi.fn();
    const alert = createOrderAlert(failed);
    alert.observe([]);
    await alert.enable();
    audio.state = "suspended";
    alert.observe([order("one")]);
    expect(failed).toHaveBeenCalledOnce();
  });
});
