import type { Metadata } from "next";
import { DemoResetScreen } from "@/modules/admin-orders";

export const metadata: Metadata = { title: "시연 초기화 | 커피킹 관리자" };

export default function DemoResetPage() {
  return <DemoResetScreen />;
}
