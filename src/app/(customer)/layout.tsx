import type { ReactNode } from "react";
import tokens from "@/shared/ui/customerTokens.module.css";
import styles from "./layout.module.css";
import { CartProvider } from "@/modules/cart";
import { getDevelopmentMenu } from "@/modules/menu/server";
import { isLoyaltyEnabled } from "@/modules/loyalty/server";
import { getServerEnv } from "@/shared/server/env";

export const dynamic = "force-dynamic";

export default async function CustomerLayout({ children }: Readonly<{ children: ReactNode }>) {
  const menus = await getDevelopmentMenu();
  const loyaltyEnabled = isLoyaltyEnabled();
  const mode = getServerEnv().paymentProvider;
  const tossClientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? null;
  return (
    <div className={`${tokens.tokens} ${styles.shell}`}>
      <CartProvider
        menus={menus}
        dataSource={menus ? "fixture" : undefined}
        loyaltyEnabled={loyaltyEnabled}
        paymentMode={mode}
        tossClientKey={tossClientKey}
      >
        {children}
      </CartProvider>
    </div>
  );
}
