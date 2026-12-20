import "server-only";

export {
  loginRequestSchema,
  logoutRequestSchema,
  type LoginRequest,
  type LogoutRequest,
} from "./domain/session";
export {
  applySetCookies,
  createAdminAuthDeps,
  loginAdmin,
  logoutAdmin,
  requireAdmin,
  type AdminAuthClient,
  type AdminAuthDeps,
  type AuthErrorInfo,
  type AuthUserResult,
} from "./server/auth";
