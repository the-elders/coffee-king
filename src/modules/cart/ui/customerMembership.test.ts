import { afterEach, describe, expect, it, vi } from "vitest";
import { getCustomerMembership } from "./customerMembership";

describe("cart customer membership lookup", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses same-origin session cookies and returns only server-owned coupon state", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { coupons: [{ couponId: "coupon-1" }] } }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await getCustomerMembership();

    expect(fetchMock).toHaveBeenCalledWith("/api/member/stamps", {
      credentials: "same-origin",
      cache: "no-store",
    });
    expect(result.ok && result.data.coupons).toHaveLength(1);
  });
});
