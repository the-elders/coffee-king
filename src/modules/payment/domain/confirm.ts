import { z } from "zod";
import { PAYMENT_STATUSES } from "@/shared/domain/status";

export const confirmPaymentRequestSchema = z
  .object({
    orderId: z.string().trim().min(1).max(64),
    paymentKey: z.string().trim().min(1),
    amount: z.number().int().safe().positive(),
  })
  .strict();

export type ConfirmPaymentRequest = z.infer<typeof confirmPaymentRequestSchema>;

export const confirmPaymentResponseSchema = z
  .object({
    paymentStatus: z.enum(PAYMENT_STATUSES),
    orderNumber: z.string().optional(),
  })
  .strict();

export type ConfirmPaymentResponse = z.infer<typeof confirmPaymentResponseSchema>;
