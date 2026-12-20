/**
 * 관리자 인증·권한 확인(P0-13, SEC-07, ADR 0005).
 * 매 요청 Supabase Auth의 getUser()로 세션을 검증하고 service_role로 admin_users UID를 대조한다.
 */
import "server-only";
import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { AppException } from "@/shared/domain/appException";
import type { Result } from "@/shared/domain/result";
import { getServerEnv } from "@/shared/server/env";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";
import type { LoginRequest } from "../domain/session";

export interface AuthErrorInfo {
  status?: number;
}

export interface AuthUserResult {
  userId: string | null;
  error?: AuthErrorInfo;
}

export interface AdminAuthClient {
  signInWithPassword(input: { email: string; password: string }): Promise<AuthUserResult>;
  getUser(): Promise<AuthUserResult>;
  signOutLocal(): Promise<{ error?: AuthErrorInfo }>;
  getSetCookies(): string[];
}

export interface AdminAuthDeps {
  createAuthClient(cookieHeader: string): AdminAuthClient;
  isAdminUser(userId: string): Promise<boolean>;
}

function isAuthServiceFailure(error: AuthErrorInfo): boolean {
  const status = error.status;
  return status === undefined || status === 0 || status === 429 || status >= 500;
}

function createCookieJar(cookieHeader: string, secure: boolean) {
  const jar = new Map<string, string>();
  for (const cookie of parseCookieHeader(cookieHeader)) {
    jar.set(cookie.name, cookie.value);
  }
  const pending = new Map<string, string>();

  return {
    getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
    setAll: (
      cookiesToSet: {
        name: string;
        value: string;
        options: Parameters<typeof serializeCookieHeader>[2];
      }[],
    ) => {
      for (const { name, value, options } of cookiesToSet) {
        const mergedOptions = {
          ...options,
          path: options.path ?? "/",
          httpOnly: true,
          sameSite: "lax" as const,
          secure,
        };
        if (value === "" || options.maxAge === 0) {
          jar.delete(name);
        } else {
          jar.set(name, value);
        }
        pending.set(name, serializeCookieHeader(name, value, mergedOptions));
      }
    },
    getSetCookies: () => [...pending.values()],
  };
}

export function createAdminAuthDeps(): AdminAuthDeps {
  const env = getServerEnv();
  const secure = env.appOrigin.startsWith("https://");

  return {
    createAuthClient(cookieHeader: string): AdminAuthClient {
      const cookies = createCookieJar(cookieHeader, secure);
      const client = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
        cookieOptions: {
          path: "/",
          httpOnly: true,
          sameSite: "lax",
          secure,
        },
        cookies: {
          getAll: cookies.getAll,
          setAll: cookies.setAll,
        },
      });

      return {
        async signInWithPassword(input) {
          const { data, error } = await client.auth.signInWithPassword(input);
          if (error) {
            return { userId: null, error: { status: error.status } };
          }
          return { userId: data.user?.id ?? null };
        },
        async getUser() {
          const { data, error } = await client.auth.getUser();
          if (error) {
            return { userId: null, error: { status: error.status } };
          }
          return { userId: data.user?.id ?? null };
        },
        async signOutLocal() {
          const { error } = await client.auth.signOut({ scope: "local" });
          return error ? { error: { status: error.status } } : {};
        },
        getSetCookies: cookies.getSetCookies,
      };
    },

    async isAdminUser(userId: string): Promise<boolean> {
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "admin_lookup_failed"),
        });
      }
      return Boolean(data);
    },
  };
}

async function authenticateAdmin(
  authClient: AdminAuthClient,
  deps: AdminAuthDeps,
): Promise<Result<{ userId: string }>> {
  const authResult = await authClient.getUser();
  if (authResult.error) {
    if (isAuthServiceFailure(authResult.error)) {
      throw new AppException("INTERNAL_ERROR", undefined, {
        cause: new Error("auth_service_error"),
      });
    }
    return { ok: false, error: { code: "UNAUTHENTICATED" } };
  }
  if (!authResult.userId) {
    return { ok: false, error: { code: "UNAUTHENTICATED" } };
  }

  const isAdmin = await deps.isAdminUser(authResult.userId);
  if (!isAdmin) {
    return { ok: false, error: { code: "FORBIDDEN" } };
  }
  return { ok: true, data: { userId: authResult.userId } };
}

export async function loginAdmin(
  input: LoginRequest,
  cookieHeader: string,
  deps: AdminAuthDeps,
): Promise<Result<{ setCookies: string[] }>> {
  const authClient = deps.createAuthClient(cookieHeader);
  const signIn = await authClient.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (signIn.error) {
    if (isAuthServiceFailure(signIn.error)) {
      throw new AppException("INTERNAL_ERROR", undefined, {
        cause: new Error("auth_service_error"),
      });
    }
    return { ok: false, error: { code: "UNAUTHENTICATED" } };
  }
  if (!signIn.userId) {
    return { ok: false, error: { code: "UNAUTHENTICATED" } };
  }

  const isAdmin = await deps.isAdminUser(signIn.userId);
  if (!isAdmin) {
    // 일반 계정이 로그인 시도한 직후 발급된 세션은 서버에서 폐기하고 쿠키를 내려주지 않는다.
    await authClient.signOutLocal();
    return { ok: false, error: { code: "FORBIDDEN" } };
  }

  return { ok: true, data: { setCookies: authClient.getSetCookies() } };
}

export async function requireAdmin(
  cookieHeader: string,
  deps: AdminAuthDeps,
): Promise<Result<{ userId: string; setCookies: string[] }>> {
  const authClient = deps.createAuthClient(cookieHeader);
  const verified = await authenticateAdmin(authClient, deps);
  if (!verified.ok) return verified;

  return {
    ok: true,
    data: {
      userId: verified.data.userId,
      setCookies: authClient.getSetCookies(),
    },
  };
}

export async function logoutAdmin(
  cookieHeader: string,
  deps: AdminAuthDeps,
): Promise<Result<{ setCookies: string[] }>> {
  const authClient = deps.createAuthClient(cookieHeader);
  const verified = await authenticateAdmin(authClient, deps);
  if (!verified.ok) return verified;

  const signOut = await authClient.signOutLocal();
  if (signOut.error && isAuthServiceFailure(signOut.error)) {
    throw new AppException("INTERNAL_ERROR", undefined, {
      cause: new Error("auth_service_error"),
    });
  }

  return { ok: true, data: { setCookies: authClient.getSetCookies() } };
}

export function applySetCookies(response: Response, setCookies: readonly string[]): Response {
  for (const cookie of setCookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}
