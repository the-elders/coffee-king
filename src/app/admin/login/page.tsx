import type { Metadata } from "next";
import { AdminLoginScreen } from "@/modules/admin-orders";

export const metadata: Metadata = { title: "로그인 | 커피킹 관리자" };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  return <AdminLoginScreen sessionExpired={reason === "session"} />;
}
