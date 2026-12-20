import { afterEach, describe, expect, it, vi } from "vitest";
import { startWakeLock } from "./wakeLock";

afterEach(() => vi.unstubAllGlobals());

function environment() {
  const document = new EventTarget() as EventTarget & { visibilityState: string };
  document.visibilityState = "visible";
  vi.stubGlobal("document", document);
  return document;
}

function sentinel() {
  const lock = new EventTarget() as EventTarget & { release: ReturnType<typeof vi.fn> };
  lock.release = vi.fn().mockImplementation(async () => {
    lock.dispatchEvent(new Event("release"));
  });
  return lock;
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("주문판 화면 꺼짐 방지 (P0-15)", () => {
  it("보일 때 획득하고 숨기면 해제하며 다시 보이면 재획득한다", async () => {
    const doc = environment();
    const first = sentinel();
    const second = sentinel();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    vi.stubGlobal("navigator", { wakeLock: { request } });
    const onStatus = vi.fn();
    const wakeLock = startWakeLock(onStatus);
    await flush();
    expect(onStatus).toHaveBeenLastCalledWith("active");
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(first.release).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenLastCalledWith("inactive");
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(onStatus).toHaveBeenLastCalledWith("active");
    wakeLock.stop();
    expect(second.release).toHaveBeenCalledTimes(1);
  });

  it("늦게 획득한 잠금은 화면을 벗어났으면 바로 해제한다", async () => {
    environment();
    const lock = sentinel();
    let resolve!: (value: typeof lock) => void;
    const request = vi.fn().mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    vi.stubGlobal("navigator", { wakeLock: { request } });
    const onStatus = vi.fn();
    const wakeLock = startWakeLock(onStatus);
    wakeLock.stop();
    resolve(lock);
    await flush();
    expect(lock.release).toHaveBeenCalledTimes(1);
    expect(onStatus).not.toHaveBeenCalledWith("active");
  });

  it("지원하지 않거나 요청이 거절되면 사용할 수 없음을 알린다", async () => {
    environment();
    vi.stubGlobal("navigator", {});
    const unsupported = vi.fn();
    startWakeLock(unsupported).stop();
    expect(unsupported).toHaveBeenCalledWith("unavailable");
    vi.stubGlobal("navigator", {
      wakeLock: { request: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    const denied = vi.fn();
    const wakeLock = startWakeLock(denied);
    await flush();
    expect(denied).toHaveBeenCalledWith("unavailable");
    wakeLock.stop();
  });

  it("활성 잠금이 해제되면 화면에서 다시 요청하고 종료할 때 해제한다", async () => {
    environment();
    const first = sentinel();
    const second = sentinel();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    vi.stubGlobal("navigator", { wakeLock: { request } });
    const onStatus = vi.fn();
    const wakeLock = startWakeLock(onStatus);
    await flush();
    first.dispatchEvent(new Event("release"));
    expect(onStatus).toHaveBeenLastCalledWith("unavailable");
    wakeLock.retry();
    wakeLock.retry();
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(onStatus).toHaveBeenLastCalledWith("active");
    wakeLock.stop();
    expect(second.release).toHaveBeenCalledTimes(1);
  });

  it("재요청이 거부되면 다시 실패 안내하고 이후 재시도할 수 있다", async () => {
    environment();
    const lock = sentinel();
    const request = vi.fn().mockRejectedValueOnce(new Error("denied")).mockResolvedValueOnce(lock);
    vi.stubGlobal("navigator", { wakeLock: { request } });
    const onStatus = vi.fn();
    const wakeLock = startWakeLock(onStatus);
    await flush();
    expect(onStatus).toHaveBeenLastCalledWith("unavailable");
    wakeLock.retry();
    await flush();
    expect(onStatus).toHaveBeenLastCalledWith("active");
    wakeLock.stop();
  });

  it("화면을 벗어났다가 돌아온 사이 늦은 요청은 현재 잠금을 덮어쓰지 않는다", async () => {
    const doc = environment();
    const stale = sentinel();
    const latest = sentinel();
    let resolve!: (value: typeof stale) => void;
    const request = vi
      .fn()
      .mockReturnValueOnce(
        new Promise((done) => {
          resolve = done;
        }),
      )
      .mockResolvedValueOnce(latest);
    vi.stubGlobal("navigator", { wakeLock: { request } });
    const onStatus = vi.fn();
    const wakeLock = startWakeLock(onStatus);
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    await flush();
    resolve(stale);
    await flush();
    expect(stale.release).toHaveBeenCalledTimes(1);
    expect(latest.release).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenLastCalledWith("active");
    wakeLock.stop();
  });
});
