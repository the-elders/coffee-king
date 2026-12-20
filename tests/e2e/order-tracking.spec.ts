import { expect, test, type Route } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const order = {
  orderId: "order-123",
  orderNumber: "028",
  orderStatus: "WAITING",
  paymentStatus: "PAID",
  totalAmount: 6500,
  items: [
    {
      name: "아이스 아메리카노",
      quantity: 2,
      unitPrice: 3000,
      subtotal: 6000,
      options: ["샷 추가"],
    },
  ],
};

async function fulfillJson(route: Route, status: number, body: unknown) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

test("목록에서 상세로 이동해 주문 내용을 모바일 화면에 표시한다", async ({ page }) => {
  await page.route("**/api/orders**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/orders") {
      await fulfillJson(route, 200, { data: { orders: [order] } });
      return;
    }
    await fulfillJson(route, 200, { data: order });
  });

  await page.goto("/");
  await page.getByRole("link", { name: "내 주문" }).click();
  await page.getByRole("link", { name: /주문번호 028/ }).click();

  await expect(page.getByRole("heading", { name: "주문 상태" })).toBeVisible();
  await expect(page.getByText("아이스 아메리카노")).toBeVisible();
  await expect(page.getByText("6,500원")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("준비 완료를 포커스 복귀 시 즉시 가져오고 5초 갱신을 유지한다", async ({ page }) => {
  let detailCalls = 0;
  await page.route("**/api/orders/order-123", async (route) => {
    detailCalls += 1;
    const updatedOrder = {
      ...order,
      orderStatus: detailCalls >= 2 ? "READY" : "PREPARING",
    };
    await fulfillJson(route, 200, { data: updatedOrder });
  });

  await page.goto("/orders/order-123");
  await expect(page.getByText("준비 중", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "알려 드릴게요" }).click();
  await expect(page.getByRole("button", { name: "소리 알림 켜짐" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("준비 완료", { exact: true }).first()).toBeVisible();
  expect(detailCalls).toBe(2);

  await expect.poll(() => detailCalls, { timeout: 6500 }).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("주문 취소 응답이 처리 중이면 완료로 오인하지 않고 취소 재요청을 막는다", async ({ page }) => {
  let currentOrder = { ...order };
  await page.route("**/api/orders/order-123**", async (route) => {
    if (route.request().method() === "POST") {
      currentOrder = { ...currentOrder, orderStatus: "CANCELLING" };
      await fulfillJson(route, 202, {
        data: { orderStatus: "CANCELLING", paymentStatus: "PAID" },
      });
      return;
    }
    await fulfillJson(route, 200, { data: currentOrder });
  });

  await page.goto("/orders/order-123");
  await page.getByRole("button", { name: "주문 취소" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "취소 요청" }).click();

  await expect(page.getByRole("status").filter({ hasText: "취소 처리 중" }).first()).toBeVisible();
  await expect(page.getByText("주문 취소와 환불이 확인되었어요.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "주문 취소" })).toHaveCount(0);
});

test("조회 토큰 만료 후 주문 정보를 숨기고 polling을 중단한다", async ({ page }) => {
  let detailCalls = 0;
  await page.route("**/api/orders/order-123", async (route) => {
    detailCalls += 1;
    await fulfillJson(route, 410, { error: { code: "TOKEN_EXPIRED" } });
  });

  await page.goto("/orders/order-123");
  await expect(page.getByText("주문 정보를 확인할 수 없어요")).toBeVisible();
  await expect(page.getByText("028")).toHaveCount(0);
  await page.waitForTimeout(5200);
  expect(detailCalls).toBe(1);
});

test("알 수 없는 서버 오류는 공통 안내로 표시하고 서버 상세를 숨긴다", async ({ page }) => {
  await page.route("**/api/orders", async (route) => {
    await fulfillJson(route, 500, {
      error: { code: "DB_STACK_TRACE", message: "private database details" },
    });
  });

  await page.goto("/orders");

  await expect(
    page.getByText("일시적인 문제가 생겼어요. 잠시 후 다시 시도해 주세요."),
  ).toBeVisible();
  await expect(page.getByText("private database details")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
