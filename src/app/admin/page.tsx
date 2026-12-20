import type { Metadata } from "next";
import { AdminBoardScreen } from "@/modules/admin-orders";

export const metadata: Metadata = { title: "주문판 | 커피킹 관리자" };

export default function AdminBoardPage() {
  return <AdminBoardScreen />;
}
