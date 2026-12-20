"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { getCustomerMenu } from "@/modules/menu";
import type { MenuItem, MenuLoadState } from "@/modules/menu";
import { buildCheckoutPort } from "./checkoutPort";
import { createCartStore } from "./cartStore";
import type { CheckoutPort } from "./cartStore";

export type CustomerState =
  | { kind: "unknown" }
  | { kind: "guest"; onLogin?: () => void }
  | { kind: "member"; couponCount: number | null };

type Props = {
  children: ReactNode;
  customer?: CustomerState;
  loyaltyEnabled?: boolean;
  checkout?: CheckoutPort;
  paymentMode?: "fake" | "toss";
  tossClientKey?: string | null;
};
type ContextValue = {
  store: ReturnType<typeof createCartStore>;
  checkout: CheckoutPort;
  menus: readonly MenuItem[] | null;
  menuStatus: MenuLoadState;
  refreshMenus: () => Promise<void>;
  dataSource: "api";
  customer: CustomerState;
  loyaltyEnabled: boolean;
  paymentMode: "fake" | "toss";
  tossClientKey: string | null;
};
const CartContext = createContext<ContextValue | null>(null);

export function CartProvider({
  children,
  customer = { kind: "unknown" },
  loyaltyEnabled = false,
  checkout: incomingCheckout,
  paymentMode = "fake",
  tossClientKey = null,
}: Props) {
  const storageKey =
    process.env.NODE_ENV === "development" ? "coffee-king:cart:fixture:v1" : "coffee-king:cart:v1";
  const [store] = useState(() => createCartStore(storageKey, () => window.localStorage));
  const [checkout] = useState(() => incomingCheckout ?? buildCheckoutPort());
  const [menus, setMenus] = useState<readonly MenuItem[] | null>(null);
  const [menuStatus, setMenuStatus] = useState<MenuLoadState>("loading");
  const loadMenus = useCallback(async () => {
    const result = await getCustomerMenu();
    if (!result.ok) {
      setMenus([]);
      setMenuStatus("error");
      return;
    }
    setMenus(result.data.menus);
    setMenuStatus("success");
  }, []);
  const refreshMenus = useCallback(async () => {
    setMenuStatus("loading");
    await loadMenus();
  }, [loadMenus]);

  useEffect(() => {
    let active = true;
    void getCustomerMenu().then((result) => {
      if (!active) return;
      if (!result.ok) {
        setMenus([]);
        setMenuStatus("error");
        return;
      }
      setMenus(result.data.menus);
      setMenuStatus("success");
    });
    return () => {
      active = false;
    };
  }, []);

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
        menuStatus,
        refreshMenus,
        dataSource: "api",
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
