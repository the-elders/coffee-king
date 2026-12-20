import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { listMyOrders, MY_ORDERS_LIMIT, type MyOrderRow, type MyOrdersDb } from "./myOrders";

const hash = (raw: string) => createHash("sha256").update(raw).digest("hex");
const NOW = new Date("2026-12-20T12:00:00.000Z");
const FUTURE = "2026-12-21T12:00:00.000Z";
const PAST = "2026-12-20T11:00:00.000Z";

function row(orderId: string, createdAt: string, over: Partial<MyOrderRow> = {}): MyOrderRow {
  return {
    orderId,
    displayNo: 1,
    orderStatus: "WAITING",
    paymentStatus: "PAID",
    totalAmount: 2500,
    createdAt,
    ...over,
  };
}

function fakeDb(tokens: Record<string, { raw: string; expiresAt: string }>, rows: MyOrderRow[]) {
  const calls = { readOrders: [] as string[][] };
  const db: MyOrdersDb = {
    async readGuestTokens(ids) {
      return ids.flatMap((id) =>
        tokens[id]
          ? [{ orderId: id, tokenHash: hash(tokens[id].raw), expiresAt: tokens[id].expiresAt }]
          : [],
      );
    },
    async readOrders(ids) {
      calls.readOrders.push(ids);
      return rows.filter((r) => ids.includes(r.orderId));
    },
  };
  return { db, calls };
}

describe("listMyOrders (요구사항 P0-12)", () => {
  it("쿠키가 없으면 DB를 부르지 않고 빈 목록", async () => {
    const { db, calls } = fakeDb({}, []);
    expect(await listMyOrders(null, db, () => NOW)).toEqual([]);
    expect(await listMyOrders("a=b", db, () => NOW)).toEqual([]);
    expect(calls.readOrders).toEqual([]);
  });

  it("토큰이 맞는 주문만 최신순으로 돌려준다", async () => {
    const { db } = fakeDb(
      { o1: { raw: "t1", expiresAt: FUTURE }, o2: { raw: "t2", expiresAt: FUTURE } },
      [
        row("o1", "2026-12-20T10:00:00.000Z", { displayNo: 1 }),
        row("o2", "2026-12-20T11:00:00.000Z", { displayNo: 2 }),
      ],
    );
    const result = await listMyOrders(
      "__Secure-ck_guest_o1=t1; __Secure-ck_guest_o2=t2",
      db,
      () => NOW,
    );
    expect(result.map((o) => o.orderId)).toEqual(["o2", "o1"]);
  });

  it("다른 토큰·만료·없는 주문은 조용히 뺀다", async () => {
    const { db, calls } = fakeDb(
      {
        o1: { raw: "t1", expiresAt: FUTURE },
        o2: { raw: "t2", expiresAt: PAST },
        o3: { raw: "t3", expiresAt: FUTURE },
      },
      [
        row("o1", "2026-12-20T10:00:00.000Z"),
        row("o2", "2026-12-20T10:00:00.000Z"),
        row("o3", "2026-12-20T10:00:00.000Z"),
      ],
    );
    const cookie =
      "__Secure-ck_guest_o1=wrong; __Secure-ck_guest_o2=t2; __Secure-ck_guest_o3=t3; __Secure-ck_guest_ghost=x";
    const result = await listMyOrders(cookie, db, () => NOW);
    expect(result.map((o) => o.orderId)).toEqual(["o3"]);
    expect(calls.readOrders).toEqual([["o3"]]);
  });

  it("결제 전(orderStatus·displayNo 없음) 주문은 제외한다", async () => {
    const { db } = fakeDb(
      { o1: { raw: "t1", expiresAt: FUTURE }, o2: { raw: "t2", expiresAt: FUTURE } },
      [
        row("o1", "2026-12-20T10:00:00.000Z", {
          orderStatus: null,
          displayNo: null,
          paymentStatus: "PENDING",
        }),
        row("o2", "2026-12-20T10:00:00.000Z"),
      ],
    );
    const result = await listMyOrders(
      "__Secure-ck_guest_o1=t1; __Secure-ck_guest_o2=t2",
      db,
      () => NOW,
    );
    expect(result.map((o) => o.orderId)).toEqual(["o2"]);
  });

  it("쿠키가 많아도 상한까지만 조회한다", async () => {
    const { db } = fakeDb({}, []);
    let asked = 0;
    db.readGuestTokens = async (ids) => {
      asked = ids.length;
      return [];
    };
    const cookie = Array.from(
      { length: MY_ORDERS_LIMIT + 10 },
      (_, i) => `__Secure-ck_guest_o${i}=t`,
    ).join("; ");
    await listMyOrders(cookie, db, () => NOW);
    expect(asked).toBe(MY_ORDERS_LIMIT);
  });
});
