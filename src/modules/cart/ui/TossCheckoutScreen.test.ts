import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TossCheckoutScreen } from "./TossCheckoutScreen";

describe("TossCheckoutScreen", () => {
  it("renders a stable loading shell on the server without touching window or the Toss script", () => {
    // Server render (no effects): identical to the first client render to avoid a hydration
    // mismatch, and it must not read window or inject the Toss SDK script. The payment-method
    // container is rendered up front so the post-mount effect can target it.
    const markup = renderToStaticMarkup(createElement(TossCheckoutScreen, { clientKey: null }));

    expect(markup).toContain("결제 수단을 불러오는 중이에요");
    expect(markup).not.toContain("js.tosspayments.com");
    expect(markup).not.toContain("결제하기");
  });
});
