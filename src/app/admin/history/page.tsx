import type { Metadata } from "next";
import { AdminHistoryScreen } from "@/modules/admin-orders";

export const metadata: Metadata = { title: "당일 목록 | 커피킹 관리자" };

export default function AdminHistoryPage() {
  return <AdminHistoryScreen />;
}
