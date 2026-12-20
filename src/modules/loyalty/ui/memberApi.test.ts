import { afterEach, describe, expect, it, vi } from "vitest";
import { getMemberStamps, logIn, logOut, signUp } from "./memberApi";

const credentials = { email: "guest@example.com", password: "demo-password" };

describe("member API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts signup credentials through same-origin guarded requests and discards response fields", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ data: { user: { id: "member-1" } } }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await signUp(credentials);

    expect(fetchMock).toHaveBeenCalledWith("/api/member/signup", {
      credentials: "same-origin",
      cache: "no-store",
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      body: JSON.stringify(credentials),
    });
    expect(result).toEqual({ ok: true, data: true });
  });

  it("posts login credentials and rejects invalid email without sending a request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ data: {} }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await logIn({ ...credentials, email: "invalid" });

    expect(result).toEqual({ ok: false, error: { code: "VALIDATION_FAILED" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads stamp and coupon state from the server with same-origin credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            stampCount: 12,
            coupons: [{ couponId: "coupon-1", label: "아메리카노 쿠폰", issuedAt: null }],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMemberStamps();

    expect(fetchMock).toHaveBeenCalledWith("/api/member/stamps", {
      credentials: "same-origin",
      cache: "no-store",
    });
    expect(result.ok && result.data.stampCount).toBe(12);
    expect(result.ok && result.data.coupons[0]?.label).toBe("아메리카노 쿠폰");
  });

  it("logs out using an empty guarded request and does not claim success for an API stub", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: {} }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "NOT_IMPLEMENTED" } }), { status: 501 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const loggedOut = await logOut();
    const login = await logIn(credentials);

    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/member/logout", {
      credentials: "same-origin",
      cache: "no-store",
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      body: "{}",
    });
    expect(loggedOut).toEqual({ ok: true, data: true });
    expect(login).toEqual({ ok: false, error: { code: "NOT_IMPLEMENTED" } });
  });
});
