import "server-only";

export {
  advanceOrderRequestSchema,
  type AdminBoardResponse,
  type AdvanceOrderRequest,
  type OrderStatusResponse,
} from "./domain/board";
export {
  loginRequestSchema,
  logoutRequestSchema,
  type LoginRequest,
  type LogoutRequest,
} from "./domain/session";
export {
  menuIdParamSchema,
  setSoldOutRequestSchema,
  type SetSoldOutRequest,
  type SetSoldOutResponse,
} from "./domain/soldOut";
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
export {
  advanceAdminOrderStatus,
  createAdminBoardDeps,
  extractOptionLabels,
  getAdminBoardOrders,
  orderIdParamSchema,
  type AdminBoardDeps,
  type RawBoardOrderRow,
  type RawOrderItemRow,
} from "./server/board";
export {
  createAdminMenuDeps,
  getAdminMenuList,
  setAdminMenuSoldOut,
  type AdminMenuDeps,
  type AdminMenuListItem,
  type AdminMenuListPayload,
  type RawAdminMenuRow,
} from "./server/soldOut";
