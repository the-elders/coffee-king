import { z } from "zod";

export const loginRequestSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const logoutRequestSchema = z.object({});

/** 화면은 세션 내용을 쓰지 않는다. 성공 여부만 본다. */
export const sessionResponseSchema = z.object({});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type LogoutRequest = z.infer<typeof logoutRequestSchema>;
