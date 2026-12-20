"use client";

import { useRouter } from "next/navigation";
import { MenuScreen } from "@/modules/menu";
import { BottomActionBar } from "@/shared/ui";
import { useCart } from "./CartProvider";
import { describeCart, priceLabel } from "./cartView";
import styles from "./CartScreen.module.css";

export function CartMenuScreen() {
  const router = useRouter();
  const cart = useCart();
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const rows = describeCart(cart.items, cart.menus ?? []);
  const total = rows.reduce((sum, row) => sum + row.subtotal, 0);
  return (
    <>
      {cart.storageError ? (
        <p className={styles.notice} role="alert">
          장바구니를 저장하거나 복원하지 못했어요. 브라우저 저장 설정을 확인해 주세요.
        </p>
      ) : null}
      {cart.limitError ? (
        <p className={styles.notice} role="alert">
          장바구니는 최대 20개 항목, 같은 메뉴와 옵션은 20잔까지 담을 수 있어요.
        </p>
      ) : null}
      <MenuScreen
        menus={cart.menus ?? []}
        dataSource={cart.dataSource}
        loyaltyEnabled={cart.loyaltyEnabled}
        status={cart.menuStatus}
        onRetry={() => void cart.refreshMenus()}
        cartReady={cart.ready && !cart.submitting && !cart.submitted}
        onAdd={(menu, selections, quantity) =>
          cart.store.add({
            menuId: menu.id,
            optionIds: Object.values(selections).flat(),
            quantity,
          })
        }
        cartBar={
          count > 0 ? (
            <BottomActionBar
              label="장바구니 보기"
              itemCount={count}
              amountLabel={rows.every((row) => !row.invalid) ? priceLabel(total) : undefined}
              onClick={() => router.push("/cart")}
            />
          ) : null
        }
      />
    </>
  );
}
