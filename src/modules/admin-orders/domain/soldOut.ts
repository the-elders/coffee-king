import { z } from "zod";

export const menuIdParamSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => value === value.trim());

export const setSoldOutRequestSchema = z.object({
  soldOut: z.boolean(),
});

export const adminMenuListSchema = z.object({
  menus: z.array(
    z.object({ id: z.string().min(1), name: z.string().min(1), soldOut: z.boolean() }),
  ),
});

export const soldOutResponseSchema = z.object({ id: z.string().min(1), soldOut: z.boolean() });

export type AdminMenu = z.infer<typeof adminMenuListSchema>["menus"][number];
export type SetSoldOutRequest = z.infer<typeof setSoldOutRequestSchema>;
export type SetSoldOutResponse = z.infer<typeof soldOutResponseSchema>;
