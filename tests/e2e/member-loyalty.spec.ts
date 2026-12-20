import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("FEATURE_LOYALTY controls customer navigation and server-owned stamp display", async ({
  page,
}) => {
  await page.route("**/api/member/stamps", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          stampCount: 12,
          coupons: [{ couponId: "coupon-1", label: "아메리카노 쿠폰", issuedAt: null }],
        },
      }),
    });
  });

  await page.goto("/");
  const memberLink = page.getByRole("link", { name: "회원", exact: true });
  if ((await memberLink.count()) === 0) {
    expect((await page.goto("/member"))?.status()).toBe(404);
    return;
  }

  await memberLink.click();
  await expect(page.getByRole("heading", { name: "회원·스탬프" })).toBeVisible();
  await expect(page.getByText("총 12개")).toBeVisible();
  await expect(page.getByText("아메리카노 쿠폰", { exact: true })).toBeVisible();
  await expect(page.getByText("보유 중")).toBeVisible();
  await expect(page.getByRole("button", { name: /쿠폰 사용/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("회원 로그인 후 서버 스탬프를 확인하고 로그아웃하면 비회원 화면으로 돌아간다", async ({
  page,
}) => {
  let authenticated = false;
  await page.route("**/api/member/stamps", async (route) => {
    if (!authenticated) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "UNAUTHENTICATED" } }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { stampCount: 4, coupons: [] } }),
    });
  });
  await page.route("**/api/member/login", async (route) => {
    authenticated = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: {} }),
    });
  });
  await page.route("**/api/member/logout", async (route) => {
    authenticated = false;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: {} }),
    });
  });

  const response = await page.goto("/member");
  if (response?.status() === 404) {
    expect(response.status()).toBe(404);
    return;
  }

  await page.getByLabel("이메일").fill("member@example.com");
  await page.getByLabel("비밀번호").fill("demo-password");
  await page.getByRole("button", { name: "로그인", exact: true }).last().click();
  await expect(page.getByText("총 4개")).toBeVisible();
  await expect(page.getByLabel("비밀번호")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page.getByRole("heading", { name: "회원 로그인" })).toBeVisible();
  await expect(page.getByText("비회원으로 메뉴 보기")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
