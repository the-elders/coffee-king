/** 체크아웃 성공 뒤 이동할 경로를 계산하는 순수 함수(결제 모드별 분기). */
export function buildPaymentRedirectUrl(
  mode: "fake" | "toss",
  orderId: string,
  amount: number,
  now: () => number = Date.now,
): string {
  if (mode === "toss") {
    return `/checkout?orderId=${encodeURIComponent(orderId)}&amount=${amount}`;
  }
  return `/payment/success?orderId=${encodeURIComponent(orderId)}&paymentKey=FAKE-${now()}&amount=${amount}`;
}
