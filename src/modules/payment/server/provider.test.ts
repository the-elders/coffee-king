import { describe, expect, it, vi } from "vitest";
import { createFakeProvider, createTossProvider, classifyTossConfirm } from "./provider";

describe("createFakeProvider", () => {
  it("resolves approved with approvedAmount equal to the requested amount", async () => {
    const provider = createFakeProvider();
    const result = await provider.confirm({
      orderId: "order-1",
      paymentKey: "pk_1",
      amount: 7000,
    });
    expect(result).toEqual({ kind: "approved", approvedAmount: 7000 });
  });
});

describe("createTossProvider request shape", () => {
  it("sends the correct URL, method, headers, and body", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ status: "DONE", totalAmount: 5000 }),
    }));
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      baseUrl: "https://api.tosspayments.com",
    });

    await provider.confirm({ orderId: "order-1", paymentKey: "pk_1", amount: 5000 });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.tosspayments.com/v1/payments/confirm");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["Authorization"]).toBe(
      `Basic ${Buffer.from("test_sk_FAKE:").toString("base64")}`,
    );
    expect(headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({
      paymentKey: "pk_1",
      orderId: "order-1",
      amount: 5000,
    });
  });

  it("sends the Idempotency-Key header when an idempotency key is provided", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ status: "DONE", totalAmount: 5000 }),
    }));
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await provider.confirm(
      { orderId: "order-1", paymentKey: "pk_1", amount: 5000 },
      { idempotencyKey: "idem-key-abc" },
    );

    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe("idem-key-abc");
  });

  it("omits the Idempotency-Key header when no key is provided", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ status: "DONE", totalAmount: 5000 }),
    }));
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await provider.confirm({ orderId: "order-1", paymentKey: "pk_1", amount: 5000 });

    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeUndefined();
  });
});

function mockFetch(ok: boolean, status: number, body: unknown) {
  return vi.fn(async () => ({
    ok,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

function mockFetchThrows() {
  return vi.fn(async () => {
    throw new Error("network down");
  }) as unknown as typeof fetch;
}

function mockFetchUnparseableBody(ok: boolean, status: number) {
  return vi.fn(async () => ({
    ok,
    status,
    json: async () => {
      throw new SyntaxError("Unexpected token");
    },
  })) as unknown as typeof fetch;
}

const REQUEST = { orderId: "order-1", paymentKey: "pk_1", amount: 5000 };

describe("createTossProvider confirm outcomes", () => {
  it("200 DONE with totalAmount resolves approved", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetch(true, 200, { status: "DONE", totalAmount: 5000 }),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({
      kind: "approved",
      approvedAmount: 5000,
    });
  });

  it("200 IN_PROGRESS resolves unknown", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetch(true, 200, { status: "IN_PROGRESS" }),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({ kind: "unknown" });
  });

  it("400 REJECT_CARD_COMPANY resolves rejected", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetch(false, 400, { code: "REJECT_CARD_COMPANY" }),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({ kind: "rejected" });
  });

  it("400 PROVIDER_ERROR resolves unknown", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetch(false, 400, { code: "PROVIDER_ERROR" }),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({ kind: "unknown" });
  });

  it("500 with empty body resolves unknown", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetch(false, 500, {}),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({ kind: "unknown" });
  });

  it("fetch throws resolves unknown, never throws out of confirm", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetchThrows(),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({ kind: "unknown" });
  });

  it("non-JSON 200 body resolves unknown", async () => {
    const provider = createTossProvider({
      secretKey: "test_sk_FAKE",
      fetchImpl: mockFetchUnparseableBody(true, 200),
    });
    await expect(provider.confirm(REQUEST)).resolves.toEqual({ kind: "unknown" });
  });

  it("never leaks the secret key when an unexpected branch occurs", async () => {
    const secretKey = "test_sk_FAKE_SECRET_123";
    const provider = createTossProvider({
      secretKey,
      fetchImpl: mockFetchThrows(),
    });
    try {
      const result = await provider.confirm(REQUEST);
      expect(JSON.stringify(result)).not.toContain(secretKey);
    } catch (error) {
      expect(String(error)).not.toContain(secretKey);
      throw error;
    }
  });
});

describe("classifyTossConfirm", () => {
  it("ok with DONE and finite totalAmount -> approved", () => {
    expect(
      classifyTossConfirm({
        ok: true,
        httpStatus: 200,
        body: { status: "DONE", totalAmount: 1234 },
      }),
    ).toEqual({ kind: "approved", approvedAmount: 1234 });
  });

  it("ok but status !== DONE -> unknown", () => {
    expect(
      classifyTossConfirm({
        ok: true,
        httpStatus: 200,
        body: { status: "IN_PROGRESS", totalAmount: 1234 },
      }),
    ).toEqual({ kind: "unknown" });
  });

  it("ok with DONE but missing totalAmount -> unknown", () => {
    expect(classifyTossConfirm({ ok: true, httpStatus: 200, body: { status: "DONE" } })).toEqual({
      kind: "unknown",
    });
  });

  it("ok with DONE but non-numeric totalAmount -> unknown", () => {
    expect(
      classifyTossConfirm({
        ok: true,
        httpStatus: 200,
        body: { status: "DONE", totalAmount: "5000" },
      }),
    ).toEqual({ kind: "unknown" });
  });

  it("not ok with a decline-set code -> rejected", () => {
    expect(
      classifyTossConfirm({ ok: false, httpStatus: 400, body: { code: "INVALID_CARD_NUMBER" } }),
    ).toEqual({ kind: "rejected" });
  });

  it("not ok with PROVIDER_ERROR -> unknown (not a decline)", () => {
    expect(
      classifyTossConfirm({ ok: false, httpStatus: 400, body: { code: "PROVIDER_ERROR" } }),
    ).toEqual({
      kind: "unknown",
    });
  });

  it("not ok with FAILED_INTERNAL_SYSTEM_PROCESSING -> unknown (not a decline)", () => {
    expect(
      classifyTossConfirm({
        ok: false,
        httpStatus: 500,
        body: { code: "FAILED_INTERNAL_SYSTEM_PROCESSING" },
      }),
    ).toEqual({ kind: "unknown" });
  });

  it("not ok with ALREADY_PROCESSED_PAYMENT -> unknown (not a decline)", () => {
    expect(
      classifyTossConfirm({
        ok: false,
        httpStatus: 409,
        body: { code: "ALREADY_PROCESSED_PAYMENT" },
      }),
    ).toEqual({ kind: "unknown" });
  });

  it("not ok with unrecognized code -> unknown", () => {
    expect(
      classifyTossConfirm({ ok: false, httpStatus: 400, body: { code: "SOME_NEW_CODE" } }),
    ).toEqual({
      kind: "unknown",
    });
  });

  it("not ok with missing body -> unknown", () => {
    expect(classifyTossConfirm({ ok: false, httpStatus: 500, body: undefined })).toEqual({
      kind: "unknown",
    });
  });
});
