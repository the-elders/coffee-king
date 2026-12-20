import { afterEach, describe, expect, it, vi } from "vitest";
import { AppException } from "@/shared/domain/appException";
import {
  applySetCookies,
  createAdminAuthDeps,
  loginAdmin,
  logoutAdmin,
  requireAdmin,
  type AdminAuthClient,
  type AdminAuthDeps,
} from "./auth";

const { createServerClientMock, getSupabaseAdminClientMock } = vi.hoisted(() => ({
  createServerClientMock: vi.fn(),
  getSupabaseAdminClientMock: vi.fn(),
}));

vi.mock("@supabase/ssr", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@supabase/ssr")>();
  return { ...actual, createServerClient: createServerClientMock };
});

vi.mock("@/shared/server/supabase/adminClient", () => ({
  getSupabaseAdminClient: getSupabaseAdminClientMock,
}));

function makeFakeDeps(overrides?: {
  client?: Partial<AdminAuthClient>;
  isAdminUser?: (userId: string) => Promise<boolean>;
}) {
  const client: AdminAuthClient = {
    signInWithPassword: vi.fn().mockResolvedValue({ userId: "admin-uid-1" }),
    getUser: vi.fn().mockResolvedValue({ userId: "admin-uid-1" }),
    signOutLocal: vi.fn().mockResolvedValue({}),
    getSetCookies: vi.fn().mockReturnValue(["sb-auth=token; Path=/; HttpOnly; SameSite=Lax"]),
    ...overrides?.client,
  };
  const createAuthClient = vi.fn().mockReturnValue(client);
  const isAdminUser = vi.fn(overrides?.isAdminUser ?? (async () => true));
  const deps: AdminAuthDeps = { createAuthClient, isAdminUser };
  return { deps, client, createAuthClient, isAdminUser };
}

function stubEnv(appOrigin = "https://coffee-king.example.com") {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
  vi.stubEnv("APP_ORIGIN", appOrigin);
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.stubEnv("NODE_ENV", "test");
}

afterEach(() => {
  vi.unstubAllEnvs();
  createServerClientMock.mockReset();
  getSupabaseAdminClientMock.mockReset();
});

describe("관리자 인증 서버 모듈 (P0-13, SEC-07)", () => {
  describe("loginAdmin", () => {
    it("관리자 명단에 있는 계정이면 세션 쿠키와 함께 성공한다", async () => {
      const { deps, client, createAuthClient, isAdminUser } = makeFakeDeps();
      const result = await loginAdmin(
        { email: "admin@example.com", password: "secret-password" },
        "old=1",
        deps,
      );

      expect(result).toEqual({
        ok: true,
        data: { setCookies: ["sb-auth=token; Path=/; HttpOnly; SameSite=Lax"] },
      });
      expect(createAuthClient).toHaveBeenCalledWith("old=1");
      expect(client.signInWithPassword).toHaveBeenCalledWith({
        email: "admin@example.com",
        password: "secret-password",
      });
      expect(isAdminUser).toHaveBeenCalledWith("admin-uid-1");
      expect(client.signOutLocal).not.toHaveBeenCalled();
    });

    it("이메일·비밀번호가 틀리면 UNAUTHENTICATED를 돌려주고 명단을 조회하지 않는다", async () => {
      const { deps, isAdminUser } = makeFakeDeps({
        client: {
          signInWithPassword: vi.fn().mockResolvedValue({ userId: null, error: { status: 400 } }),
        },
      });

      const result = await loginAdmin({ email: "admin@example.com", password: "wrong" }, "", deps);
      expect(result).toEqual({ ok: false, error: { code: "UNAUTHENTICATED" } });
      expect(isAdminUser).not.toHaveBeenCalled();
    });

    it("일반 회원이 로그인하면 세션을 폐기하고 쿠키 없이 FORBIDDEN을 돌려준다", async () => {
      const { deps, client } = makeFakeDeps({
        isAdminUser: async () => false,
      });

      const result = await loginAdmin({ email: "member@example.com", password: "pw" }, "", deps);
      expect(result).toEqual({ ok: false, error: { code: "FORBIDDEN" } });
      expect(client.signOutLocal).toHaveBeenCalledTimes(1);
      expect(client.getSetCookies).not.toHaveBeenCalled();
    });

    it("인증 서버 장애(5xx·네트워크·429)는 INTERNAL_ERROR 예외를 던지고 이메일·비밀번호를 남기지 않는다", async () => {
      const { deps } = makeFakeDeps({
        client: {
          signInWithPassword: vi.fn().mockResolvedValue({ userId: null, error: { status: 503 } }),
        },
      });

      const error = await loginAdmin(
        { email: "secret-admin@example.com", password: "super-secret-password" },
        "",
        deps,
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe("INTERNAL_ERROR");
      const serialized = `${(error as Error).message} ${String((error as Error).cause)}`;
      expect(serialized).not.toContain("secret-admin@example.com");
      expect(serialized).not.toContain("super-secret-password");
    });
  });

  describe("requireAdmin", () => {
    it("매 요청 getUser() UID를 admin_users와 대조해 통과시키며 갱신된 쿠키를 돌려준다", async () => {
      const { deps, client, isAdminUser } = makeFakeDeps();
      const result = await requireAdmin("sb-auth=existing", deps);

      expect(result).toEqual({
        ok: true,
        data: {
          userId: "admin-uid-1",
          setCookies: ["sb-auth=token; Path=/; HttpOnly; SameSite=Lax"],
        },
      });
      expect(client.getUser).toHaveBeenCalledTimes(1);
      expect(isAdminUser).toHaveBeenCalledWith("admin-uid-1");
    });

    it("세션이 없거나 만료되면 UNAUTHENTICATED를 돌려준다", async () => {
      const { deps, isAdminUser } = makeFakeDeps({
        client: {
          getUser: vi.fn().mockResolvedValue({ userId: null, error: { status: 400 } }),
        },
      });

      const result = await requireAdmin("", deps);
      expect(result).toEqual({ ok: false, error: { code: "UNAUTHENTICATED" } });
      expect(isAdminUser).not.toHaveBeenCalled();
    });

    it("일반 회원 세션이면 FORBIDDEN을 돌려준다", async () => {
      const { deps, client } = makeFakeDeps({
        client: {
          getUser: vi.fn().mockResolvedValue({ userId: "member-uid-1" }),
        },
        isAdminUser: async () => false,
      });

      const result = await requireAdmin("sb-auth=member", deps);
      expect(result).toEqual({ ok: false, error: { code: "FORBIDDEN" } });
      expect(client.getSetCookies).not.toHaveBeenCalled();
    });

    it("인증 서버 5xx 오류는 INTERNAL_ERROR 예외를 던진다", async () => {
      const { deps } = makeFakeDeps({
        client: {
          getUser: vi.fn().mockResolvedValue({ userId: null, error: { status: 0 } }),
        },
      });

      await expect(requireAdmin("sb-auth=x", deps)).rejects.toMatchObject({
        code: "INTERNAL_ERROR",
      });
    });
  });

  describe("logoutAdmin", () => {
    it("관리자 세션이면 로컬 로그아웃 후 쿠키 삭제 헤더를 돌려준다", async () => {
      const { deps, client } = makeFakeDeps({
        client: {
          getSetCookies: vi.fn().mockReturnValue(["sb-auth=; Max-Age=0; Path=/; HttpOnly"]),
        },
      });

      const result = await logoutAdmin("sb-auth=valid", deps);
      expect(result).toEqual({
        ok: true,
        data: { setCookies: ["sb-auth=; Max-Age=0; Path=/; HttpOnly"] },
      });
      expect(client.signOutLocal).toHaveBeenCalledTimes(1);
    });

    it("비로그인 요청은 UNAUTHENTICATED이고 signOut을 부르지 않는다", async () => {
      const { deps, client } = makeFakeDeps({
        client: {
          getUser: vi.fn().mockResolvedValue({ userId: null, error: { status: 401 } }),
        },
      });

      const result = await logoutAdmin("", deps);
      expect(result).toEqual({ ok: false, error: { code: "UNAUTHENTICATED" } });
      expect(client.signOutLocal).not.toHaveBeenCalled();
    });

    it("일반 회원 세션은 FORBIDDEN이고 signOut을 부르지 않는다", async () => {
      const { deps, client } = makeFakeDeps({
        isAdminUser: async () => false,
      });

      const result = await logoutAdmin("sb-auth=member", deps);
      expect(result).toEqual({ ok: false, error: { code: "FORBIDDEN" } });
      expect(client.signOutLocal).not.toHaveBeenCalled();
    });

    it("signOut 중 인증 서버 5xx 오류는 INTERNAL_ERROR 예외를 던진다", async () => {
      const { deps } = makeFakeDeps({
        client: {
          signOutLocal: vi.fn().mockResolvedValue({ error: { status: 500 } }),
        },
      });

      await expect(logoutAdmin("sb-auth=valid", deps)).rejects.toMatchObject({
        code: "INTERNAL_ERROR",
      });
    });
  });

  describe("createAdminAuthDeps", () => {
    it("HTTPS APP_ORIGIN이면 HttpOnly·SameSite=Lax·Secure 쿠키를 만들고 동일 이름의 최신 값만 유지한다", () => {
      stubEnv("https://coffee-king.example.com");
      createServerClientMock.mockImplementation((_url, _key, options) => {
        const { getAll, setAll } = options.cookies;
        return {
          auth: {
            signInWithPassword: vi.fn().mockImplementation(async () => {
              expect(getAll()).toEqual([{ name: "sb-test-auth-token", value: "old" }]);
              setAll([{ name: "sb-test-auth-token", value: "refreshed", options: {} }], {});
              setAll([{ name: "sb-test-auth-token", value: "", options: { maxAge: 0 } }], {});
              expect(getAll()).toEqual([]);
              return { data: { user: { id: "u-1" } }, error: null };
            }),
            getUser: vi.fn(),
            signOut: vi.fn(),
          },
        };
      });

      const deps = createAdminAuthDeps();
      const client = deps.createAuthClient("sb-test-auth-token=old");
      return client.signInWithPassword({ email: "a@b.com", password: "pw" }).then(() => {
        const setCookies = client.getSetCookies();
        expect(setCookies).toHaveLength(1);
        expect(setCookies[0]).toContain("sb-test-auth-token=");
        expect(setCookies[0]).toContain("Max-Age=0");
        expect(setCookies[0]).toContain("HttpOnly");
        expect(setCookies[0]).toContain("SameSite=Lax");
        expect(setCookies[0]).toContain("Secure");
      });
    });

    it("HTTP 로컬 APP_ORIGIN에서는 Secure 속성 없이 HttpOnly·SameSite=Lax 쿠키를 만든다", async () => {
      stubEnv("http://localhost:3000");
      createServerClientMock.mockImplementation((_url, _key, options) => ({
        auth: {
          signInWithPassword: vi.fn().mockImplementation(async () => {
            options.cookies.setAll([{ name: "sb-local-auth", value: "abc", options: {} }], {});
            return { data: { user: { id: "u-1" } }, error: null };
          }),
          getUser: vi.fn(),
          signOut: vi.fn(),
        },
      }));

      const deps = createAdminAuthDeps();
      const client = deps.createAuthClient("");
      await client.signInWithPassword({ email: "a@b.com", password: "pw" });
      const [cookie] = client.getSetCookies();
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Lax");
      expect(cookie).not.toContain("Secure");
    });

    it("isAdminUser는 admin_users 조회가 실패하면 INTERNAL_ERROR 예외를 던진다", async () => {
      stubEnv();
      const maybeSingle = vi.fn().mockResolvedValue({
        data: null,
        error: { code: "42P01", message: "db error" },
      });
      const eq = vi.fn().mockReturnValue({ maybeSingle });
      const select = vi.fn().mockReturnValue({ eq });
      getSupabaseAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue({ select }) });

      const deps = createAdminAuthDeps();
      await expect(deps.isAdminUser("admin-uid")).rejects.toMatchObject({
        code: "INTERNAL_ERROR",
      });
    });
  });

  describe("applySetCookies", () => {
    it("여러 Set-Cookie 헤더를 응답에 모두 추가한다", () => {
      const response = Response.json({ data: {} });
      applySetCookies(response, ["a=1; Path=/; HttpOnly", "b=2; Path=/; HttpOnly"]);
      expect(response.headers.getSetCookie()).toEqual([
        "a=1; Path=/; HttpOnly",
        "b=2; Path=/; HttpOnly",
      ]);
    });
  });
});
