"use client";

import type { CustomerState } from "./CartProvider";

export function CustomerSummary({ customer }: { customer: CustomerState }) {
  if (customer.kind === "unknown")
    return <p>회원 상태를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.</p>;
  if (customer.kind === "guest")
    return (
      <>
        <h2>비회원 주문</h2>
        <p>로그인 없이 주문할 수 있어요. 주문 조회에는 현재 브라우저를 사용해 주세요.</p>
        {customer.onLogin ? (
          <button type="button" onClick={customer.onLogin}>
            회원 로그인
          </button>
        ) : null}
      </>
    );
  return (
    <>
      <h2>회원 주문</h2>
      <p>수령 완료 후 유료 음료 1잔당 스탬프 1개가 적립돼요.</p>
      <p>
        {customer.couponCount === null
          ? "보유 쿠폰을 확인하지 못했어요."
          : `보유 쿠폰 ${customer.couponCount}장`}
      </p>
    </>
  );
}
