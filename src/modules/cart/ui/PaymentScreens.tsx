"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getErrorMessage } from "@/shared/domain/errors";
import { PageHeader, StatePanel, SyncBanner } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import {
  confirmPayment,
  getOrderNumber,
  getPaymentOrderStatus,
  isTerminalOrderLookupError,
  isUncertainPaymentError,
  parsePaymentCallback,
} from "./paymentFlow";
import type { PaymentResponse } from "./paymentFlow";
import styles from "./PaymentScreens.module.css";

type ConfirmationState =
  | { kind: "loading" }
  | { kind: "checking" }
  | { kind: "confirmed"; orderId: string; orderNumber: string | null }
  | { kind: "rejected" }
  | { kind: "amount-mismatch" }
  | { kind: "unavailable" }
  | { kind: "invalid" };

const attemptKey = (orderId: string) => `coffee-king:payment-attempt:${orderId}`;
const confirmationRequests = new Map<string, ReturnType<typeof confirmPayment>>();

function hasAttempt(orderId: string) {
  try {
    return window.sessionStorage.getItem(attemptKey(orderId)) !== null;
  } catch {
    return false;
  }
}

function markAttempt(orderId: string) {
  try {
    window.sessionStorage.setItem(attemptKey(orderId), "started");
  } catch {
    // The in-memory guard still prevents duplicate requests during this page visit.
  }
}

function clearAttempt(orderId: string) {
  try {
    window.sessionStorage.removeItem(attemptKey(orderId));
  } catch {
    // No recovery marker was stored.
  }
}

function PaidState({ orderId, orderNumber }: { orderId: string; orderNumber: string | null }) {
  return (
    <>
      <StatePanel
        variant="empty"
        title="결제가 확인됐어요"
        description={orderNumber ? `주문번호 ${orderNumber}` : "주문 상태를 확인할 수 있어요."}
        action={
          <Link className={styles.linkButton} href={`/orders/${encodeURIComponent(orderId)}`}>
            주문 상태 보기
          </Link>
        }
      />
      <p className={styles.note}>시연용 테스트 결제입니다.</p>
    </>
  );
}

export function PaymentSuccessScreen() {
  const [state, setState] = useState<ConfirmationState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("orderId")?.trim();
    const callback = parsePaymentCallback(window.location.search);

    if (!orderId || orderId.length > 64 || (!callback && !hasAttempt(orderId))) {
      void Promise.resolve().then(() => {
        if (active) setState({ kind: "invalid" });
      });
      return () => {
        active = false;
      };
    }

    window.history.replaceState(
      null,
      "",
      `/payment/success?orderId=${encodeURIComponent(orderId)}`,
    );

    const setConfirmed = (data: PaymentResponse) => {
      if (active && data.paymentStatus === "PAID") {
        setState({
          kind: "confirmed",
          orderId,
          orderNumber: getOrderNumber(data),
        });
      }
    };

    const poll = async () => {
      if (!active) return;
      const result = await getPaymentOrderStatus(orderId);
      if (!active) return;
      if (result.ok && result.data.paymentStatus === "PAID") {
        setConfirmed(result.data);
        return;
      }
      if (result.ok && result.data.paymentStatus === "FAILED") {
        clearAttempt(orderId);
        setState({ kind: "rejected" });
        return;
      }
      if (!result.ok && result.error.code === "NOT_IMPLEMENTED") {
        setState({ kind: "unavailable" });
        return;
      }
      if (!result.ok && isTerminalOrderLookupError(result.error.code)) {
        setState({ kind: "unavailable" });
        return;
      }
      timer = setTimeout(() => void poll(), 5000);
    };

    const startPolling = () => {
      if (!active) return;
      setState({ kind: "checking" });
      timer = setTimeout(() => void poll(), 5000);
    };

    const applyConfirmation = (result: Awaited<ReturnType<typeof confirmPayment>>) => {
      if (!active) return;
      if (result.ok) {
        if (result.data.paymentStatus === "PAID") {
          setConfirmed(result.data);
          return;
        }
        if (result.data.paymentStatus === "FAILED") {
          clearAttempt(orderId);
          setState({ kind: "rejected" });
          return;
        }
        startPolling();
        return;
      }
      if (result.error.code === "PAYMENT_REJECTED") {
        clearAttempt(orderId);
        setState({ kind: "rejected" });
        return;
      }
      if (result.error.code === "AMOUNT_MISMATCH") {
        clearAttempt(orderId);
        setState({ kind: "amount-mismatch" });
        return;
      }
      if (result.error.code === "NOT_IMPLEMENTED") {
        setState({ kind: "unavailable" });
        return;
      }
      if (isUncertainPaymentError(result.error.code)) {
        startPolling();
        return;
      }
      setState({ kind: "unavailable" });
    };

    const pendingRequest = confirmationRequests.get(orderId);
    if (pendingRequest) {
      void pendingRequest.then(applyConfirmation).catch(() => {
        if (active) setState({ kind: "unavailable" });
      });
    } else if (!callback || hasAttempt(orderId)) {
      startPolling();
    } else {
      markAttempt(orderId);
      const request = confirmPayment(callback);
      confirmationRequests.set(orderId, request);
      void request
        .then(applyConfirmation)
        .catch(() => {
          if (active) setState({ kind: "unavailable" });
        })
        .finally(() => {
          if (confirmationRequests.get(orderId) === request) confirmationRequests.delete(orderId);
        });
    }

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="결제 확인" />
      {state.kind === "loading" ? (
        <StatePanel variant="loading" title="결제 결과를 확인하고 있어요" />
      ) : state.kind === "checking" ? (
        <>
          <SyncBanner message={getErrorMessage("PAYMENT_UNKNOWN")} />
          <p className={styles.note}>확인 화면을 닫아도 결제 결과는 다시 확인할 수 있어요.</p>
        </>
      ) : state.kind === "confirmed" ? (
        <PaidState orderId={state.orderId} orderNumber={state.orderNumber} />
      ) : state.kind === "rejected" ? (
        <StatePanel
          variant="error"
          title="결제가 승인되지 않았어요"
          description={`${getErrorMessage("PAYMENT_REJECTED")} 장바구니에서 다시 진행해 주세요.`}
          action={
            <Link className={styles.linkButton} href="/cart">
              장바구니로
            </Link>
          }
        />
      ) : state.kind === "amount-mismatch" ? (
        <StatePanel
          variant="error"
          title="결제 금액을 확인할 수 없어요"
          description={getErrorMessage("AMOUNT_MISMATCH")}
          action={
            <Link className={styles.linkButton} href="/cart">
              장바구니로
            </Link>
          }
        />
      ) : state.kind === "invalid" ? (
        <StatePanel
          variant="error"
          title="결제 정보를 확인할 수 없어요"
          description="결제 결과에 필요한 정보가 없습니다. 장바구니에서 주문 상태를 확인해 주세요."
          action={
            <Link className={styles.linkButton} href="/cart">
              장바구니로
            </Link>
          }
        />
      ) : (
        <StatePanel
          variant="error"
          title="결제 결과를 아직 확인할 수 없어요"
          description="중복 결제를 막기 위해 다시 결제하지 않았어요. 잠시 후 주문 상태를 확인해 주세요."
          action={
            <Link className={styles.linkButton} href="/cart">
              장바구니로
            </Link>
          }
        />
      )}
    </main>
  );
}

export function PaymentFailureScreen() {
  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="결제 실패" />
      <StatePanel
        variant="error"
        title="결제가 취소되었거나 완료되지 않았어요"
        description="장바구니 내용은 그대로 보관되어 있어요. 다시 확인한 뒤 결제를 진행해 주세요."
        action={
          <Link className={styles.linkButton} href="/cart">
            장바구니로
          </Link>
        }
      />
    </main>
  );
}

export function FakeCheckoutScreen() {
  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="테스트 결제" />
      <StatePanel
        variant="error"
        title="테스트 결제를 아직 시작할 수 없어요"
        description="주문 생성과 결제 승인 API가 준비되면 연결됩니다. 결제가 완료된 것으로 처리하지 않았어요."
        action={
          <Link className={styles.linkButton} href="/cart">
            장바구니로
          </Link>
        }
      />
    </main>
  );
}
