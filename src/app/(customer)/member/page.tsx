import { notFound } from "next/navigation";
import { MemberScreen } from "@/modules/loyalty";
import { isLoyaltyEnabled } from "@/modules/loyalty/server";

export const dynamic = "force-dynamic";

export default function MemberPage() {
  if (!isLoyaltyEnabled()) notFound();
  return <MemberScreen />;
}
