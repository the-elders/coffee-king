import type { BoardOrder } from "../domain/board";

/** 한 화면에서 이미 본 주문을 기억해 폴링과 복구 시 중복 알림을 막는다. */
export function createOrderAlert(onSoundUnavailable: () => void) {
  const seen = new Set<string>();
  const pending = new Set<string>();
  let initialized = false;
  let context: AudioContext | null = null;
  let nextToneAt = 0;
  let enabled = false;
  let activated = false;

  function playTone() {
    if (!context || context.state !== "running") throw new Error("Audio is unavailable");
    const start = Math.max(context.currentTime, nextToneAt);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.36);
    nextToneAt = start + 0.55;
  }

  async function enable() {
    try {
      if (!context || context.state === "closed") {
        context = new AudioContext();
        nextToneAt = 0;
        context.onstatechange = () => {
          if (enabled && context?.state !== "running") {
            enabled = false;
            onSoundUnavailable();
          }
        };
      }
      await context.resume();
      playTone();
      enabled = true;
      activated = true;
      playPending();
      return true;
    } catch {
      enabled = false;
      return false;
    }
  }

  function playPending() {
    for (const orderId of pending) {
      playTone();
      pending.delete(orderId);
    }
  }

  function observe(orders: readonly BoardOrder[]) {
    const waiting = new Set(
      orders.filter((order) => order.orderStatus === "WAITING").map((order) => order.orderId),
    );
    for (const orderId of pending) {
      if (!waiting.has(orderId)) pending.delete(orderId);
    }
    for (const order of orders) {
      if (!seen.has(order.orderId)) {
        seen.add(order.orderId);
        if (initialized && order.orderStatus === "WAITING" && activated) {
          pending.add(order.orderId);
        }
      }
    }
    initialized = true;
    if (enabled) {
      try {
        playPending();
      } catch {
        enabled = false;
        onSoundUnavailable();
      }
    }
  }

  function close() {
    enabled = false;
    if (context && context.state !== "closed") void context.close().catch(() => undefined);
    context = null;
  }

  return { enable, observe, close };
}
