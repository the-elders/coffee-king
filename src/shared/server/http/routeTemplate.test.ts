import { describe, expect, it } from "vitest";
import { PAYMENT_ROUTE, UNKNOWN_ROUTE_TEMPLATE, toRouteTemplate } from "./routeTemplate";

describe("toRouteTemplate", () => {
  it("정적 경로는 그대로 템플릿이다", () => {
    expect(toRouteTemplate("/api/menu")).toBe("/api/menu");
  });

  it("동적 ID는 [param] 형태로 바뀐다", () => {
    expect(toRouteTemplate("/api/orders/abc-123")).toBe("/api/orders/[orderId]");
    expect(toRouteTemplate("/api/admin/menu/xyz")).toBe("/api/admin/menu/[menuId]");
  });

  it("알려지지 않은 경로는 UNKNOWN_ROUTE_TEMPLATE이다", () => {
    expect(toRouteTemplate("/api/does-not-exist")).toBe(UNKNOWN_ROUTE_TEMPLATE);
  });
});

describe("PAYMENT_ROUTE", () => {
  it("결제·취소·재확인 경로를 포함한다", () => {
    expect(PAYMENT_ROUTE).toContain("/api/payments/confirm");
    expect(PAYMENT_ROUTE).toContain("/api/orders/[orderId]/cancel");
    expect(PAYMENT_ROUTE).toContain("/api/admin/orders/[orderId]/cancel");
    expect(PAYMENT_ROUTE).toContain("/api/admin/orders/[orderId]/recheck");
  });
});
