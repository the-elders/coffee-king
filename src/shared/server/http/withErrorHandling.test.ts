import { describe, expect, it, vi } from "vitest";
import { AppException } from "@/shared/domain/appException";
import { withErrorHandling } from "./withErrorHandling";

describe("withErrorHandling", () => {
  it("정상 응답을 그대로 돌려준다", async () => {
    const handler = withErrorHandling(() => Response.json({ data: { ok: true } }));
    const response = await handler();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { ok: true } });
  });

  it("AppException은 그 code로 응답한다", async () => {
    const handler = withErrorHandling(() => {
      throw new AppException("NOT_FOUND", "order-1");
    });
    const response = await handler();
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "NOT_FOUND", message: "order-1" } });
  });

  it("예상 못 한 예외는 500 INTERNAL_ERROR로 바꾸고 내부 메시지를 숨긴다", async () => {
    const handler = withErrorHandling(() => {
      throw new Error("secret db connection string leaked here");
    });
    const response = await handler();
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: { code: "INTERNAL_ERROR" } });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("Next의 제어용 예외(digest가 NEXT_로 시작)는 다시 던진다", async () => {
    const control = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/x;307;",
    });
    const handler = withErrorHandling(() => {
      throw control;
    });
    await expect(handler()).rejects.toBe(control);
  });

  it("unexpectedCode를 지정하면(결제 승인) 그 코드로 바꾼다", async () => {
    const handler = withErrorHandling(
      () => {
        throw new Error("timeout");
      },
      { unexpectedCode: "PAYMENT_UNKNOWN" },
    );
    const response = await handler();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: { code: "PAYMENT_UNKNOWN" } });
  });

  it("AppException('INTERNAL_ERROR', ...)도 unexpectedCode로 바뀐다(docs/04 130행)", async () => {
    const handler = withErrorHandling(
      () => {
        throw new AppException("INTERNAL_ERROR", "secret db connection string");
      },
      { unexpectedCode: "PAYMENT_UNKNOWN" },
    );
    const response = await handler();
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toEqual({ error: { code: "PAYMENT_UNKNOWN" } });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("명시적 업무 코드의 AppException은 unexpectedCode가 있어도 바뀌지 않는다", async () => {
    const handler = withErrorHandling(
      () => {
        throw new AppException("NOT_FOUND", "order-1");
      },
      { unexpectedCode: "PAYMENT_UNKNOWN" },
    );
    const response = await handler();
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "NOT_FOUND", message: "order-1" } });
  });

  it("AppException('INTERNAL_ERROR', ...)의 message는 기본 코드일 때도 응답에 담기지 않는다", async () => {
    const handler = withErrorHandling(() => {
      throw new AppException("INTERNAL_ERROR", "secret db connection string");
    });
    const response = await handler();
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: { code: "INTERNAL_ERROR" } });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("5xx만 로그에 남기고 4xx AppException은 남기지 않는다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const notFound = withErrorHandling(() => {
      throw new AppException("NOT_FOUND");
    });
    await notFound();
    expect(spy).not.toHaveBeenCalled();

    const internal = withErrorHandling(() => {
      throw new Error("boom");
    });
    await internal();
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("일반 라우트의 5xx는 메서드·경로 템플릿·코드·예외/원인 이름과 message를 남긴다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = withErrorHandling<[Request]>(() => {
      throw new Error("boom", { cause: new Error("root cause") });
    });
    const request = new Request("http://localhost:3000/api/menu", { method: "GET" });
    await handler(request);
    expect(spy).toHaveBeenCalledWith({
      method: "GET",
      routeTemplate: "/api/menu",
      code: "INTERNAL_ERROR",
      errorName: "Error",
      errorMessage: "boom",
      causeName: "Error",
      causeMessage: "root cause",
    });
    spy.mockRestore();
  });

  it("결제·취소·재확인 경로의 5xx는 경로 템플릿과 코드만 남긴다(민감 경로)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = withErrorHandling<[Request]>(() => {
      throw new Error("payment secret leaked");
    });
    const request = new Request("http://localhost:3000/api/payments/confirm?token=secret", {
      method: "POST",
    });
    await handler(request);
    expect(spy).toHaveBeenCalledWith({
      routeTemplate: "/api/payments/confirm",
      code: "INTERNAL_ERROR",
    });
    spy.mockRestore();
  });

  it("표에 없는 경로의 5xx는 경로 템플릿과 코드만 남긴다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = withErrorHandling<[Request]>(() => {
      throw new Error("boom");
    });
    const request = new Request("http://localhost:3000/api/does-not-exist", { method: "GET" });
    await handler(request);
    expect(spy).toHaveBeenCalledWith({ routeTemplate: "unknown", code: "INTERNAL_ERROR" });
    spy.mockRestore();
  });
});
