"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageHeader, StatePanel } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import styles from "./PaymentScreens.module.css";

interface TossWidgets {
  setAmount: (amount: { currency: string; value: number }) => Promise<void>;
  renderPaymentMethods: (options: { selector: string; variantKey: string }) => Promise<unknown>;
  renderAgreement: (options: { selector: string; variantKey: string }) => Promise<unknown>;
  requestPayment: (options: {
    orderId: string;
    orderName: string;
    successUrl: string;
    failUrl: string;
  }) => Promise<void>;
}
interface TossPaymentsInstance {
  widgets: (options: { customerKey: string }) => TossWidgets;
}
type TossPaymentsFactory = ((clientKey: string) => TossPaymentsInstance) & { ANONYMOUS: string };

declare global {
  interface Window {
    TossPayments?: TossPaymentsFactory;
  }
}

const SDK_URL = "https://js.tosspayments.com/v2/standard";
let sdkPromise: Promise<void> | null = null;

function loadTossSdk(): Promise<void> {
  if (window.TossPayments) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SDK_URL;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Toss SDK를 불러오지 못했습니다"));
      document.head.appendChild(script);
    });
  }
  return sdkPromise;
}

// loading: 서버와 클라이언트 첫 렌더가 동일(hydration 불일치 방지). 결제수단 컨테이너를 함께
// 그려 두어, 마운트 뒤 effect의 renderPaymentMethods가 대상 엘리먼트를 찾을 수 있게 한다.
type WidgetState =
  | { kind: "loading" }
  | { kind: "config" }
  | { kind: "ready"; widgets: TossWidgets; orderId: string }
  | { kind: "error" };

function readParamsFromLocation(): { orderId: string; amount: number } | null {
  if (typeof window === "undefined") return null;
  const search = new URLSearchParams(window.location.search);
  const orderId = search.get("orderId")?.trim() ?? "";
  const amount = Number(search.get("amount") ?? "0");
  return { orderId, amount };
}

export function TossCheckoutScreen({ clientKey }: { clientKey?: string | null }) {
  // NEXT_PUBLIC_ 클라이언트 키는 클라이언트 번들에 인라인된다. 서버 컴포넌트에서 읽어
  // prop으로 넘기면 dev에서 값이 비는 경우가 있어, 여기서 직접 읽는 것을 기본으로 둔다.
  const resolvedKey = clientKey ?? process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? null;
  const [state, setState] = useState<WidgetState>({ kind: "loading" });
  const initedRef = useRef(false);

  useEffect(() => {
    if (initedRef.current) return;
    initedRef.current = true;
    void (async () => {
      const params = readParamsFromLocation();
      if (!resolvedKey || !params || !params.orderId || params.amount <= 0) {
        setState({ kind: "config" });
        return;
      }
      try {
        await loadTossSdk();
        const factory = window.TossPayments;
        if (!factory) throw new Error("Toss SDK가 없습니다");
        const tp = factory(resolvedKey);
        const widgets = tp.widgets({ customerKey: factory.ANONYMOUS });
        await widgets.setAmount({ currency: "KRW", value: params.amount });
        await Promise.all([
          widgets.renderPaymentMethods({ selector: "#payment-method", variantKey: "DEFAULT" }),
          widgets.renderAgreement({ selector: "#agreement", variantKey: "AGREEMENT" }),
        ]);
        setState({ kind: "ready", widgets, orderId: params.orderId });
      } catch {
        setState({ kind: "error" });
      }
    })();
  }, [resolvedKey]);

  if (state.kind === "config") {
    return (
      <main className={`${tokens.tokens} ${styles.page}`}>
        <PageHeader title="결제" />
        <StatePanel
          variant="error"
          title="결제 설정을 확인할 수 없어요"
          description="Toss 결제 설정이 없어 결제를 진행할 수 없어요. 장바구니에서 다시 시도해 주세요."
          action={
            <Link className={styles.linkButton} href="/cart">
              장바구니로
            </Link>
          }
        />
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className={`${tokens.tokens} ${styles.page}`}>
        <PageHeader title="결제" />
        <StatePanel
          variant="error"
          title="결제 수단을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요."
          action={
            <Link className={styles.linkButton} href="/cart">
              장바구니로
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="결제" />
      {state.kind === "loading" ? (
        <StatePanel variant="loading" title="결제 수단을 불러오는 중이에요" />
      ) : null}
      <div id="payment-method" />
      <div id="agreement" />
      {state.kind === "ready" ? (
        <button
          type="button"
          onClick={() => {
            void state.widgets.requestPayment({
              orderId: state.orderId,
              orderName: "커피킹 주문",
              successUrl: `${window.location.origin}/payment/success`,
              failUrl: `${window.location.origin}/payment/fail`,
            });
          }}
        >
          결제하기
        </button>
      ) : null}
    </main>
  );
}
