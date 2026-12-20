"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "@/shared/domain/errors";
import type { ErrorCode } from "@/shared/domain/errors";
import type { CustomerState } from "./CartProvider";
import { getCustomerMembership } from "./customerMembership";
import styles from "./CartScreen.module.css";

export function CustomerSummary({
  customer,
  loyaltyEnabled,
}: {
  customer: CustomerState;
  loyaltyEnabled: boolean;
}) {
  const [resolvedCustomer, setResolvedCustomer] = useState<CustomerState | null>(null);
  const [checking, setChecking] = useState(loyaltyEnabled && customer.kind === "unknown");
  const [error, setError] = useState<ErrorCode | null>(null);

  const refresh = useCallback(async () => {
    setChecking(true);
    const result = await getCustomerMembership();
    setChecking(false);
    if (result.ok) {
      setResolvedCustomer({ kind: "member", couponCount: result.data.coupons.length });
      setError(null);
    } else if (result.error.code === "UNAUTHENTICATED" || result.error.code === "TOKEN_EXPIRED") {
      setResolvedCustomer({ kind: "guest" });
      setError(null);
    } else {
      setError(result.error.code);
    }
  }, []);

  useEffect(() => {
    if (!loyaltyEnabled || customer.kind !== "unknown") return;
    const initialCheck = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(initialCheck);
  }, [customer.kind, loyaltyEnabled, refresh]);

  const resolved = resolvedCustomer ?? (loyaltyEnabled ? customer : { kind: "guest" as const });
  const memberLink = loyaltyEnabled ? (
    <Link className={styles.memberLink} href="/member">
      회원 로그인·스탬프 보기
    </Link>
  ) : null;

  if (checking && resolved.kind === "unknown") {
    return (
      <p className={styles.customerMuted} role="status">
        회원 상태를 확인하고 있어요.
      </p>
    );
  }

  if (resolved.kind === "unknown") {
    return (
      <div className={styles.customerSummary}>
        <div>
          <h2>비회원 주문</h2>
          <p className={styles.customerMuted}>
            회원 상태를 확인하지 못했어요. 비회원 주문은 계속할 수 있어요.
          </p>
          {error ? (
            <p className={styles.customerError} role="alert">
              {getErrorMessage(error)}
            </p>
          ) : null}
        </div>
        <div className={styles.customerActions}>
          <button type="button" className={styles.customerLink} onClick={() => void refresh()}>
            다시 확인
          </button>
          {memberLink}
        </div>
      </div>
    );
  }

  if (resolved.kind === "guest") {
    return (
      <div className={styles.customerSummary}>
        <div>
          <h2>비회원 주문</h2>
          <p className={styles.customerMuted}>
            로그인하지 않아도 주문할 수 있어요. 주문 조회에는 현재 브라우저를 사용해 주세요.
          </p>
        </div>
        {customer.kind === "guest" && customer.onLogin ? (
          <button type="button" className={styles.customerLink} onClick={customer.onLogin}>
            회원 로그인
          </button>
        ) : (
          memberLink
        )}
      </div>
    );
  }

  return (
    <div className={styles.customerSummary}>
      <div>
        <h2>회원 주문</h2>
        <p className={styles.customerMuted}>수령 완료 후 유료 음료 1잔당 스탬프 1개가 적립돼요.</p>
        <p className={styles.customerMuted}>
          {resolved.couponCount === null
            ? "보유 쿠폰을 확인하지 못했어요."
            : `보유 쿠폰 ${resolved.couponCount}장`}
        </p>
        <p className={styles.customerMuted}>쿠폰은 보유 현황만 표시하며 주문에 사용하지 않아요.</p>
      </div>
      {memberLink}
    </div>
  );
}
