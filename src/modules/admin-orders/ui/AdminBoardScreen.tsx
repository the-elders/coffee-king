"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { ErrorCode } from "@/shared/domain/errors";
import { AdminBoardView } from "./AdminBoardView";
import { isAdminSessionError, logOutAdmin } from "./adminApi";
import { createAdminBoardStore, startBoardPolling } from "./boardRuntime";
import { INITIAL_BOARD_STATE } from "./boardStore";
import { createOrderAlert } from "./orderAlert";
import { startWakeLock, type WakeLockStatus } from "./wakeLock";

const CLOCK_MS = 10_000;

export function AdminBoardScreen() {
  const router = useRouter();
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const [enablingSound, setEnablingSound] = useState(false);
  const [wakeStatus, setWakeStatus] = useState<WakeLockStatus>("inactive");
  const enabling = useRef(false);
  const active = useRef(false);
  const retryWakeLock = useRef<(() => void) | null>(null);
  const [alert] = useState(() =>
    createOrderAlert(() => {
      setSoundEnabled(false);
      setSoundError(true);
    }),
  );
  const [store] = useState(() => createAdminBoardStore(router, alert.observe));
  const state = useSyncExternalStore(store.subscribe, store.getState, () => INITIAL_BOARD_STATE);
  const [now, setNow] = useState(() => Date.now());
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<ErrorCode | null>(null);

  useEffect(() => {
    active.current = true;
    const wakeLock = startWakeLock(setWakeStatus);
    retryWakeLock.current = wakeLock.retry;
    const stopPolling = startBoardPolling(() => {
      setNow(Date.now());
      void store.refresh();
    });
    const clock = window.setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => {
      active.current = false;
      stopPolling();
      retryWakeLock.current = null;
      wakeLock.stop();
      alert.close();
      window.clearInterval(clock);
    };
  }, [store, alert]);

  async function enableSound() {
    if (enabling.current) return;
    enabling.current = true;
    setEnablingSound(true);
    const success = await alert.enable();
    enabling.current = false;
    if (!active.current) {
      alert.close();
      return;
    }
    setEnablingSound(false);
    setSoundEnabled(success);
    setSoundError(!success);
  }

  async function logOut() {
    setLoggingOut(true);
    setLogoutError(null);
    const result = await logOutAdmin();
    if (result.ok || isAdminSessionError(result.error.code)) {
      router.replace("/admin/login");
      return;
    }
    setLogoutError(result.error.code);
    setLoggingOut(false);
  }

  return (
    <AdminBoardView
      soundEnabled={soundEnabled}
      soundError={soundError}
      enablingSound={enablingSound}
      wakeStatus={wakeStatus}
      onEnableSound={() => void enableSound()}
      onRetryWakeLock={() => retryWakeLock.current?.()}
      state={state}
      now={now}
      logoutError={logoutError}
      loggingOut={loggingOut}
      onRetry={() => void store.retry()}
      onAdvance={(orderId, request) => void store.advanceOrder(orderId, request)}
      onRecheck={(orderId) => void store.recheckOrder(orderId)}
      onCancel={(orderId, request) => void store.cancelOrder(orderId, request)}
      onLogout={() => void logOut()}
    />
  );
}
