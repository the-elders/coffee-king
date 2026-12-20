import type { ReactNode } from "react";
import tokens from "@/shared/ui/customerTokens.module.css";
import styles from "./layout.module.css";
import { CartProvider } from "@/modules/cart";
import { getDevelopmentMenu } from "@/modules/menu/server";
import { isLoyaltyEnabled } from "@/modules/loyalty/server";

export const dynamic = "force-dynamic";

export default async function CustomerLayout({ children }: Readonly<{ children: ReactNode }>) {
  const menus = await getDevelopmentMenu();
  const loyaltyEnabled = isLoyaltyEnabled();
  return (
    <div className={`${tokens.tokens} ${styles.shell}`}>
      <CartProvider
        menus={menus}
        dataSource={menus ? "fixture" : undefined}
        loyaltyEnabled={loyaltyEnabled}
      >
        {children}
      </CartProvider>
    </div>
  );
}
