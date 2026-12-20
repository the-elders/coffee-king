import { TossCheckoutScreen } from "@/modules/cart";

export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? null;
  return <TossCheckoutScreen clientKey={clientKey} />;
}
