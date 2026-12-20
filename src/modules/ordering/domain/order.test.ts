import { describe, expect, it } from "vitest";
import { createOrderRequestSchema, createOrderResponseSchema } from "./order";

describe("createOrderRequestSchema", () => {
  it("accepts a valid request shape", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [{ menuId: "americano-hot", quantity: 1, optionIds: [] }],
    });
    expect(result.success).toBe(true);
  });
});

describe("createOrderResponseSchema", () => {
  it("accepts a valid response shape", () => {
    const result = createOrderResponseSchema.safeParse({ orderId: "order-1", amount: 2000 });
    expect(result.success).toBe(true);
  });
});

describe("strict unknown fields", () => {
  it("rejects an unknown top-level request field", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [{ menuId: "americano-hot", quantity: 1, optionIds: [] }],
      extra: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown item field", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [{ menuId: "americano-hot", quantity: 1, optionIds: [], price: 2000 }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown response field", () => {
    const result = createOrderResponseSchema.safeParse({
      orderId: "order-1",
      amount: 2000,
      userId: "u1",
    });
    expect(result.success).toBe(false);
  });
});

describe("item count boundaries", () => {
  const item = { menuId: "americano-hot", quantity: 1, optionIds: [] };

  it("accepts 1 item", () => {
    expect(createOrderRequestSchema.safeParse({ items: [item] }).success).toBe(true);
  });

  it("accepts 20 items", () => {
    expect(
      createOrderRequestSchema.safeParse({ items: Array.from({ length: 20 }, () => item) }).success,
    ).toBe(true);
  });

  it("rejects 0 items", () => {
    expect(createOrderRequestSchema.safeParse({ items: [] }).success).toBe(false);
  });

  it("rejects 21 items", () => {
    expect(
      createOrderRequestSchema.safeParse({ items: Array.from({ length: 21 }, () => item) }).success,
    ).toBe(false);
  });
});

describe("quantity boundaries", () => {
  const withQuantity = (quantity: unknown) => ({
    items: [{ menuId: "americano-hot", quantity, optionIds: [] }],
  });

  it("accepts quantity 1", () => {
    expect(createOrderRequestSchema.safeParse(withQuantity(1)).success).toBe(true);
  });

  it("accepts quantity 20", () => {
    expect(createOrderRequestSchema.safeParse(withQuantity(20)).success).toBe(true);
  });

  it("rejects quantity 0", () => {
    expect(createOrderRequestSchema.safeParse(withQuantity(0)).success).toBe(false);
  });

  it("rejects quantity 21", () => {
    expect(createOrderRequestSchema.safeParse(withQuantity(21)).success).toBe(false);
  });

  it("rejects a fractional quantity", () => {
    expect(createOrderRequestSchema.safeParse(withQuantity(1.5)).success).toBe(false);
  });

  it("rejects a non-numeric quantity", () => {
    expect(createOrderRequestSchema.safeParse(withQuantity("1")).success).toBe(false);
  });
});

describe("ids", () => {
  it("rejects an empty menuId", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [{ menuId: "", quantity: 1, optionIds: [] }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty optionId", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [{ menuId: "americano-hot", quantity: 1, optionIds: [""] }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects duplicate optionIds within an item", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [
        {
          menuId: "americano-hot",
          quantity: 1,
          optionIds: ["americano-hot-shot-one", "americano-hot-shot-one"],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("accepts an empty optionIds array", () => {
    const result = createOrderRequestSchema.safeParse({
      items: [{ menuId: "americano-hot", quantity: 1, optionIds: [] }],
    });
    expect(result.success).toBe(true);
  });
});

describe("response field rules", () => {
  it("rejects an empty orderId", () => {
    expect(createOrderResponseSchema.safeParse({ orderId: "", amount: 2000 }).success).toBe(false);
  });

  it("rejects a non-positive amount", () => {
    expect(createOrderResponseSchema.safeParse({ orderId: "order-1", amount: 0 }).success).toBe(
      false,
    );
  });

  it("rejects a non-safe-integer amount", () => {
    expect(createOrderResponseSchema.safeParse({ orderId: "order-1", amount: 1.5 }).success).toBe(
      false,
    );
  });
});
