import type { Metadata } from "next";
import { SoldOutScreen } from "@/modules/admin-orders";

export const metadata: Metadata = { title: "품절 관리 | 커피킹 관리자" };

export default function SoldOutPage() {
  return <SoldOutScreen />;
}
