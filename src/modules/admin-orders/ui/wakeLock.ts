export type WakeLockStatus = "active" | "inactive" | "unavailable";

/** 주문판이 보이는 동안 화면 꺼짐 방지를 유지한다. */
export function startWakeLock(onStatus: (status: WakeLockStatus) => void) {
  let stopped = false;
  let generation = 0;
  let pendingGeneration: number | null = null;
  let current: WakeLockSentinel | null = null;

  function release(sentinel: WakeLockSentinel) {
    void sentinel.release().catch(() => {
      if (!stopped) onStatus("unavailable");
    });
  }

  function acquire() {
    if (stopped || document.visibilityState !== "visible" || current) return;
    if (!("wakeLock" in navigator)) {
      onStatus("unavailable");
      return;
    }
    const requestGeneration = generation;
    if (pendingGeneration === requestGeneration) return;
    pendingGeneration = requestGeneration;
    onStatus("inactive");
    void navigator.wakeLock.request("screen").then(
      (sentinel) => {
        if (pendingGeneration === requestGeneration) pendingGeneration = null;
        if (stopped || requestGeneration !== generation || document.visibilityState !== "visible") {
          release(sentinel);
          return;
        }
        current = sentinel;
        sentinel.addEventListener("release", () => {
          if (current !== sentinel) return;
          current = null;
          if (!stopped) onStatus("unavailable");
        });
        onStatus("active");
      },
      () => {
        if (pendingGeneration === requestGeneration) pendingGeneration = null;
        if (
          !stopped &&
          requestGeneration === generation &&
          document.visibilityState === "visible"
        ) {
          onStatus("unavailable");
        }
      },
    );
  }

  function onVisibilityChange() {
    if (document.visibilityState === "visible") {
      acquire();
      return;
    }
    generation += 1;
    const sentinel = current;
    current = null;
    if (sentinel) release(sentinel);
    onStatus("inactive");
  }

  document.addEventListener("visibilitychange", onVisibilityChange);
  acquire();
  return {
    retry: acquire,
    stop() {
      stopped = true;
      generation += 1;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      const sentinel = current;
      current = null;
      if (sentinel) release(sentinel);
    },
  };
}
