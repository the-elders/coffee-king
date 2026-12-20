import { describe, expect, it, vi } from "vitest";
import { AdminBoardScreen, AdminHistoryScreen, AdminLoginScreen } from "@/modules/admin-orders";
import AdminHistoryPage from "./history/page";
import AdminLayout from "./layout";
import AdminLoginPage from "./login/page";
import AdminBoardPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

describe("관리자 페이지 조립", () => {
  it("주문판 페이지는 주문판 화면을 레이아웃 안에 그대로 둔다 (P0-14)", () => {
    const page = AdminBoardPage();
    expect(page.type).toBe(AdminBoardScreen);
    expect(AdminLayout({ children: page })).toBe(page);
  });

  it("로그인 페이지는 reason=session일 때만 만료 안내를 켠다 (P0-13)", async () => {
    const expired = await AdminLoginPage({
      searchParams: Promise.resolve({ reason: "session" }),
    });
    const direct = await AdminLoginPage({ searchParams: Promise.resolve({}) });
    expect(expired.type).toBe(AdminLoginScreen);
    expect(expired.props.sessionExpired).toBe(true);
    expect(direct.props.sessionExpired).toBe(false);
  });

  it("당일 목록 페이지는 당일 완료·취소 화면을 그대로 렌더링한다 (P1-03)", () => {
    const page = AdminHistoryPage();
    expect(page.type).toBe(AdminHistoryScreen);
  });
});
