import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/shared/server/env";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";
import type { Database } from "@/shared/server/supabase/database.types";
import {
  confirmPayment,
  type BeginOutcome,
  type ConfirmOutcome,
  type FinalizeOutcome,
  type PaymentConfirmDb,
} from "./server/confirmPayment";
import { verifyGuestOrderAccess, type OrderAccessDb } from "./server/orderAccess";
import { createFakeProvider, createTossProvider, type PaymentProvider } from "./server/provider";

export { confirmPayment, verifyGuestOrderAccess };
export type { BeginOutcome, ConfirmOutcome, FinalizeOutcome, PaymentConfirmDb, OrderAccessDb };

export function getPaymentProvider(): PaymentProvider {
  const env = getServerEnv();
  if (env.paymentProvider === "toss") {
    return createTossProvider({ secretKey: env.tossSecretKey ?? "" });
  }
  return createFakeProvider();
}

function parseBeginOutcome(data: unknown): BeginOutcome {
  if (typeof data !== "object" || data === null || !("outcome" in data)) {
    throw new Error("begin_payment_confirmation returned an unexpected shape");
  }
  const row = data as Record<string, unknown>;
  switch (row.outcome) {
    case "proceed":
      return {
        outcome: "proceed",
        idempotencyKey: typeof row.idempotency_key === "string" ? row.idempotency_key : undefined,
      };
    case "amount_mismatch":
      return { outcome: "amount_mismatch" };
    case "in_progress":
      return { outcome: "in_progress" };
    case "already_paid":
      return {
        outcome: "already_paid",
        orderNumber: typeof row.order_number === "string" ? row.order_number : undefined,
      };
    case "rejected":
      return { outcome: "rejected" };
    case "not_found":
      return { outcome: "not_found" };
    default:
      throw new Error(
        `begin_payment_confirmation returned an unknown outcome: ${String(row.outcome)}`,
      );
  }
}

function parseFinalizeOutcome(data: unknown): FinalizeOutcome {
  if (typeof data !== "object" || data === null || !("outcome" in data)) {
    throw new Error("finalize_payment_confirmation returned an unexpected shape");
  }
  const row = data as Record<string, unknown>;
  switch (row.outcome) {
    case "paid":
      return {
        outcome: "paid",
        orderNumber: typeof row.order_number === "string" ? row.order_number : undefined,
      };
    case "already_paid":
      return {
        outcome: "already_paid",
        orderNumber: typeof row.order_number === "string" ? row.order_number : undefined,
      };
    case "failed":
      return { outcome: "failed" };
    case "conflict":
      return { outcome: "conflict" };
    case "not_found":
      return { outcome: "not_found" };
    default:
      throw new Error(
        `finalize_payment_confirmation returned an unknown outcome: ${String(row.outcome)}`,
      );
  }
}

export function createConfirmDb(): PaymentConfirmDb {
  const client = getSupabaseAdminClient() as SupabaseClient<Database>;
  return {
    async begin(orderId, paymentKey, amount) {
      const { data, error } = await client.rpc("begin_payment_confirmation", {
        p_order_id: orderId,
        p_payment_key: paymentKey,
        p_amount: amount,
      });
      if (error) throw error;
      return parseBeginOutcome(data);
    },
    async finalize(orderId, paymentKey, paid) {
      const { data, error } = await client.rpc("finalize_payment_confirmation", {
        p_order_id: orderId,
        p_payment_key: paymentKey,
        p_paid: paid,
      });
      if (error) throw error;
      return parseFinalizeOutcome(data);
    },
  };
}

export function createOrderAccessDb(): OrderAccessDb {
  const client = getSupabaseAdminClient() as SupabaseClient<Database>;
  return {
    async hasValidGuestToken(orderId, tokenHash) {
      const { data, error } = await client
        .from("guest_order_tokens")
        .select("guest_order_token_id")
        .eq("order_ref", orderId)
        .eq("token_hash", tokenHash)
        .gt("expires_at", new Date().toISOString())
        .limit(1);
      if (error) throw error;
      return Array.isArray(data) && data.length > 0;
    },
  };
}
