import { z } from "zod";
import { apiFetch } from "@/shared/domain/apiFetch";
import type { ErrorCode } from "@/shared/domain/errors";
import type { Result } from "@/shared/domain/result";
import { mutationHeaders } from "@/shared/domain/mutation";

const credentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const completedSchema = z.object({}).transform(() => true as const);

const couponSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    couponId: z.string().trim().min(1).optional(),
    label: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1).optional(),
    issuedAt: z.string().nullable().optional(),
  })
  .refine((coupon) => Boolean(coupon.id ?? coupon.couponId))
  .transform((coupon) => ({
    id: coupon.id ?? coupon.couponId ?? "",
    label: coupon.label ?? coupon.name ?? coupon.title ?? "아메리카노 쿠폰",
    issuedAt: coupon.issuedAt ?? null,
  }));

export const memberStampsResponseSchema = z.object({
  stampCount: z.number().int().nonnegative(),
  coupons: z.array(couponSchema),
});

export type MemberCredentials = z.infer<typeof credentialsSchema>;
export type MemberStampsResponse = z.infer<typeof memberStampsResponseSchema>;

const privateRequest = { credentials: "same-origin" as const, cache: "no-store" as const };

function sendCredentials(
  path: "/api/member/signup" | "/api/member/login",
  input: MemberCredentials,
) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve<Result<true>>({
      ok: false,
      error: { code: "VALIDATION_FAILED" as ErrorCode },
    });
  }

  return apiFetch(path, completedSchema, {
    ...privateRequest,
    method: "POST",
    headers: mutationHeaders(),
    body: JSON.stringify(parsed.data),
  });
}

export function signUp(input: MemberCredentials) {
  return sendCredentials("/api/member/signup", input);
}

export function logIn(input: MemberCredentials) {
  return sendCredentials("/api/member/login", input);
}

export function logOut() {
  return apiFetch("/api/member/logout", completedSchema, {
    ...privateRequest,
    method: "POST",
    headers: mutationHeaders(),
    body: "{}",
  });
}

export function getMemberStamps() {
  return apiFetch("/api/member/stamps", memberStampsResponseSchema, privateRequest);
}

export function isMissingMemberSession(code: ErrorCode) {
  return code === "UNAUTHENTICATED" || code === "TOKEN_EXPIRED";
}
