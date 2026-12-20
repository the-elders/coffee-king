"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import type { MenuItem } from "@/modules/menu";
import { buildCheckoutPort } from "./checkoutPort";
import { createCartStore } from "./cartStore";
import type { CheckoutPort } from "./cartStore";

export type CustomerState =
  | { kind: "unknown" }
  | { kind: "guest"; onLogin?: () => void }
  | { kind: "member"; couponCount: number | null };

type Props = {
  children: ReactNode;
  menus: readonly MenuItem[] | null;
  dataSource?: "fixture" | "api";
  customer?: CustomerState;
  loyaltyEnabled?: boolean;
  checkout?: CheckoutPort;
  paymentMode?: "fake" | "toss";
  tossClientKey?: string | null;
};
type ContextValue = Omit<Props, "children" | "checkout"> & {
  store: ReturnType<typeof createCartStore>;
  checkout: CheckoutPort;
};
const CartContext = createContext<ContextValue | null>(null);

export function CartProvider({
  children,
  menus,
  dataSource,
  customer = { kind: "unknown" },
  loyaltyEnabled = false,
  checkout: incomingCheckout,
  paymentMode = "fake",
  tossClientKey = null,
}: Props) {
  const storageKey =
    dataSource === "fixture" ? "coffee-king:cart:fixture:v1" : "coffee-king:cart:v1";
  const [store] = useState(() => createCartStore(storageKey, () => window.localStorage));
  const [checkout] = useState(() => incomingCheckout ?? buildCheckoutPort());
  useEffect(() => {
    store.load();
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) store.load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [store, storageKey]);

  return (
    <CartContext.Provider
      value={{
        store,
        menus,
        dataSource,
        customer,
        loyaltyEnabled,
        checkout,
        paymentMode,
        tossClientKey,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("CartProvider가 필요합니다");
  const snapshot = useSyncExternalStore(
    context.store.subscribe,
    context.store.getSnapshot,
    context.store.getServerSnapshot,
  );
  return { ...context, ...snapshot };
}
