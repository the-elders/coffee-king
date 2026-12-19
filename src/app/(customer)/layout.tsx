import type { ReactNode } from "react";
import tokens from "@/shared/ui/customerTokens.module.css";
import styles from "./layout.module.css";
import { CartProvider } from "@/modules/cart";
import { getDevelopmentMenu } from "@/modules/menu/server";

export default async function CustomerLayout({ children }: Readonly<{ children: ReactNode }>) {
  const menus = await getDevelopmentMenu();
  return (
    <div className={`${tokens.tokens} ${styles.shell}`}>
      <CartProvider menus={menus} dataSource={menus ? "fixture" : undefined}>
        {children}
      </CartProvider>
    </div>
  );
}
