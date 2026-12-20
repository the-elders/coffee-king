import { z } from "zod";

// 메뉴 API의 상세 필드는 아직 확정되지 않아 화면에 필요한 필드만 검사한다.
export const adminMenuListSchema = z.object({
  menus: z.array(
    z.object({ id: z.string().min(1), name: z.string().min(1), soldOut: z.boolean() }),
  ),
});

export const soldOutResponseSchema = z.object({ id: z.string().min(1), soldOut: z.boolean() });
export type AdminMenu = z.infer<typeof adminMenuListSchema>["menus"][number];
