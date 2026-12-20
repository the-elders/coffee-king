import { OrderDetailScreen } from "@/modules/cart";

export default async function OrderDetailPage({
  params,
}: Readonly<{ params: Promise<{ orderId: string }> }>) {
  const { orderId } = await params;
  return <OrderDetailScreen key={orderId} orderId={orderId} />;
}
