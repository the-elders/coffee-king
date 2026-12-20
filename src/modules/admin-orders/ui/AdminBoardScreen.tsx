"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { ErrorCode } from "@/shared/domain/errors";
import { AdminBoardView } from "./AdminBoardView";
import { isAdminSessionError, logOutAdmin } from "./adminApi";
import { createAdminBoardStore, startBoardPolling } from "./boardRuntime";
import { INITIAL_BOARD_STATE } from "./boardStore";

const CLOCK_MS = 10_000;

export function AdminBoardScreen() {
  const router = useRouter();
  const [store] = useState(() => createAdminBoardStore(router));
  const state = useSyncExternalStore(store.subscribe, store.getState, () => INITIAL_BOARD_STATE);
  const [now, setNow] = useState(() => Date.now());
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<ErrorCode | null>(null);

  useEffect(() => {
    const stopPolling = startBoardPolling(() => {
      setNow(Date.now());
      void store.refresh();
    });
    const clock = window.setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => {
      stopPolling();
      window.clearInterval(clock);
    };
  }, [store]);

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
      state={state}
      now={now}
      logoutError={logoutError}
      loggingOut={loggingOut}
      onRetry={() => void store.retry()}
      onAdvance={(orderId, request) => void store.advanceOrder(orderId, request)}
      onLogout={() => void logOut()}
    />
  );
}
