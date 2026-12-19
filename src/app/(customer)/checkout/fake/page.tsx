import { notFound } from "next/navigation";
import { FakeCheckoutScreen } from "@/modules/cart";
import { isFakeCheckoutEnabled } from "@/modules/cart/server";

export const dynamic = "force-dynamic";

export default function FakeCheckoutPage() {
  if (!isFakeCheckoutEnabled()) notFound();
  return <FakeCheckoutScreen />;
}
