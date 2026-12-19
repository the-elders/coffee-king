/**
 * 원시 URL 대신 로그에 남길 경로 템플릿(ADR 0009). 알려진 경로만 표에서 찾는다.
 */
const KNOWN_ROUTE_TEMPLATES = [
  "/api/health",
  "/api/menu",
  "/api/orders",
  "/api/orders/[orderId]",
  "/api/orders/[orderId]/cancel",
  "/api/payments/confirm",
  "/api/admin/login",
  "/api/admin/logout",
  "/api/admin/orders",
  "/api/admin/orders/history",
  "/api/admin/orders/[orderId]/status",
  "/api/admin/orders/[orderId]/cancel",
  "/api/admin/orders/[orderId]/recheck",
  "/api/admin/menu",
  "/api/admin/menu/[menuId]",
  "/api/admin/demo-reset",
  "/api/member/signup",
  "/api/member/login",
  "/api/member/logout",
  "/api/member/stamps",
] as const;

/** 표에 없는 경로일 때의 로그용 값. */
export const UNKNOWN_ROUTE_TEMPLATE = "unknown";

/** 결제 승인·손님/관리자 취소·관리자 재확인 경로(ADR 0009 덧붙임). */
export const PAYMENT_ROUTE: readonly string[] = [
  "/api/payments/confirm",
  "/api/orders/[orderId]/cancel",
  "/api/admin/orders/[orderId]/cancel",
  "/api/admin/orders/[orderId]/recheck",
];

export function toRouteTemplate(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  for (const template of KNOWN_ROUTE_TEMPLATES) {
    const templateSegments = template.split("/").filter(Boolean);
    if (templateSegments.length !== segments.length) continue;
    const matches = templateSegments.every(
      (segment, index) => segment.startsWith("[") || segment === segments[index],
    );
    if (matches) return template;
  }
  return UNKNOWN_ROUTE_TEMPLATE;
}
