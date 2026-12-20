import { afterEach, describe, expect, it, vi } from "vitest";
import { adminMenuListSchema, menuIdParamSchema, soldOutResponseSchema } from "../domain/soldOut";

const { getSupabaseAdminClientMock } = vi.hoisted(() => ({
  getSupabaseAdminClientMock: vi.fn(),
}));

vi.mock("@/shared/server/supabase/adminClient", () => ({
  getSupabaseAdminClient: getSupabaseAdminClientMock,
}));

import {
  createAdminMenuDeps,
  getAdminMenuList,
  setAdminMenuSoldOut,
  type AdminMenuDeps,
  type RawAdminMenuRow,
} from "./soldOut";

const SAMPLE_MENUS: RawAdminMenuRow[] = [
  {
    menu_id: "americano-hot",
    name: "아메리카노 (HOT)",
    description: "깔끔한 기본 메뉴",
    price: 2000,
    image_url: null,
    is_sold_out: false,
  },
  {
    menu_id: "matcha-latte",
    name: "말차라떼",
    description: "쌉싸름한 말차",
    price: 3500,
    image_url: "/images/matcha.png",
    is_sold_out: true,
  },
];

function makeFakeDeps(overrides: Partial<AdminMenuDeps> = {}): AdminMenuDeps {
  return {
    listMenus: vi.fn().mockResolvedValue(SAMPLE_MENUS),
    updateSoldOut: vi.fn().mockResolvedValue({ menu_id: "americano-hot", is_sold_out: true }),
    ...overrides,
  };
}

afterEach(() => {
  getSupabaseAdminClientMock.mockReset();
});

describe("관리자 품절 관리 서버 모듈 (P0-16)", () => {
  describe("menuIdParamSchema", () => {
    it("앞뒤 공백이 있거나 비어 있거나 64자를 넘으면 거절한다", () => {
      expect(menuIdParamSchema.safeParse("americano-hot").success).toBe(true);
      expect(menuIdParamSchema.safeParse(" americano-hot ").success).toBe(false);
      expect(menuIdParamSchema.safeParse("   ").success).toBe(false);
      expect(menuIdParamSchema.safeParse("").success).toBe(false);
      expect(menuIdParamSchema.safeParse("a".repeat(65)).success).toBe(false);
    });
  });

  describe("getAdminMenuList", () => {
    it("DB 메뉴 행을 관리자 메뉴 응답 스키마 형식으로 변환한다", async () => {
      const deps = makeFakeDeps();
      const result = await getAdminMenuList(deps);

      expect(adminMenuListSchema.safeParse(result).success).toBe(true);
      expect(result).toEqual({
        menus: [
          {
            id: "americano-hot",
            name: "아메리카노 (HOT)",
            description: "깔끔한 기본 메뉴",
            price: 2000,
            imageUrl: null,
            soldOut: false,
          },
          {
            id: "matcha-latte",
            name: "말차라떼",
            description: "쌉싸름한 말차",
            price: 3500,
            imageUrl: "/images/matcha.png",
            soldOut: true,
          },
        ],
      });
    });
  });

  describe("setAdminMenuSoldOut", () => {
    it("메뉴가 존재하면 품절 상태를 갱신하고 id·soldOut을 돌려준다", async () => {
      const deps = makeFakeDeps();
      const result = await setAdminMenuSoldOut("americano-hot", { soldOut: true }, deps);

      expect(deps.updateSoldOut).toHaveBeenCalledWith("americano-hot", true);
      expect(result).toEqual({ ok: true, data: { id: "americano-hot", soldOut: true } });
      if (result.ok) {
        expect(soldOutResponseSchema.safeParse(result.data).success).toBe(true);
      }
    });

    it("없는 메뉴면 MENU_NOT_FOUND를 돌려준다", async () => {
      const deps = makeFakeDeps({ updateSoldOut: vi.fn().mockResolvedValue(null) });
      const result = await setAdminMenuSoldOut("unknown-menu", { soldOut: false }, deps);

      expect(result).toEqual({ ok: false, error: { code: "MENU_NOT_FOUND" } });
    });
  });

  describe("createAdminMenuDeps", () => {
    it("listMenus는 menus 테이블을 조회하고 DB 오류를 INTERNAL_ERROR로 바꾼다", async () => {
      const secondOrder = vi.fn().mockResolvedValue({ data: SAMPLE_MENUS, error: null });
      const firstOrder = vi.fn().mockReturnValue({ order: secondOrder });
      const select = vi.fn().mockReturnValue({ order: firstOrder });
      const from = vi.fn().mockReturnValue({ select });
      getSupabaseAdminClientMock.mockReturnValue({ from });

      const deps = createAdminMenuDeps();
      await expect(deps.listMenus()).resolves.toEqual(SAMPLE_MENUS);
      expect(from).toHaveBeenCalledWith("menus");

      secondOrder.mockResolvedValueOnce({ data: null, error: { code: "08006" } });
      await expect(deps.listMenus()).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    });

    it("updateSoldOut은 menu_id로 is_sold_out을 갱신하고 DB 오류를 INTERNAL_ERROR로 바꾼다", async () => {
      const maybeSingle = vi
        .fn()
        .mockResolvedValueOnce({
          data: { menu_id: "americano-hot", is_sold_out: true },
          error: null,
        })
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: null, error: { code: "57014" } });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eq = vi.fn().mockReturnValue({ select });
      const update = vi.fn().mockReturnValue({ eq });
      const from = vi.fn().mockReturnValue({ update });
      getSupabaseAdminClientMock.mockReturnValue({ from });

      const deps = createAdminMenuDeps();
      await expect(deps.updateSoldOut("americano-hot", true)).resolves.toEqual({
        menu_id: "americano-hot",
        is_sold_out: true,
      });
      expect(from).toHaveBeenCalledWith("menus");
      expect(update).toHaveBeenCalledWith({ is_sold_out: true });
      expect(eq).toHaveBeenCalledWith("menu_id", "americano-hot");

      await expect(deps.updateSoldOut("missing", false)).resolves.toBeNull();
      await expect(deps.updateSoldOut("err", true)).rejects.toMatchObject({
        code: "INTERNAL_ERROR",
      });
    });
  });
});
