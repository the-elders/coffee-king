"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ProductImage } from "@/modules/menu";
import { BottomActionBar, PageHeader, QuantityControl, StatePanel } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import { cartKey, MAX_CART_QUANTITY } from "../domain/cart";
import { useCart } from "./CartProvider";
import { describeCart, priceLabel } from "./cartView";
import { CustomerSummary } from "./CustomerSummary";
import { buildPaymentRedirectUrl } from "./paymentRedirect";
import styles from "./CartScreen.module.css";

export function CartScreen() {
  const cart = useCart();
  const router = useRouter();
  const rows = describeCart(cart.items, cart.menus ?? []);
  const result = cart.checkoutResult;
  const redirected = useRef(false);
  useEffect(() => {
    if (!result?.ok || redirected.current) return;
    redirected.current = true;
    router.push(buildPaymentRedirectUrl(cart.paymentMode ?? "fake", result.orderId, result.amount));
  }, [result, router, cart.paymentMode]);
  const soldOutId =
    result && !result.ok && result.reason === "sold-out" ? result.menuId : undefined;
  const total = rows.reduce((sum, row) => sum + row.subtotal, 0);
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const locked = cart.submitting || cart.submitted;
  const blocked =
    !cart.ready ||
    locked ||
    cart.storageError ||
    !cart.checkout ||
    rows.length === 0 ||
    rows.some((row) => row.invalid || row.menu?.soldOut || row.entry.menuId === soldOutId);
  const failure =
    result && !result.ok
      ? {
          "sold-out": "품절된 메뉴를 삭제한 뒤 다시 주문해 주세요.",
          unauthenticated: "로그인 상태를 다시 확인해 주세요. 장바구니는 유지돼요.",
          unavailable: "지금은 주문을 진행할 수 없어요. 잠시 후 다시 시도해 주세요.",
          failed: "주문을 진행하지 못했어요. 장바구니는 유지돼요. 다시 시도해 주세요.",
          uncertain: "주문 결과를 확인하지 못했어요. 다시 결제하지 말고 매장에 문의해 주세요.",
        }[result.reason]
      : null;

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="장바구니" onBack={() => router.push("/")} backLabel="메뉴로 돌아가기" />
      {!cart.ready ? (
        <StatePanel variant="loading" title="장바구니 불러오는 중" />
      ) : cart.items.length === 0 ? (
        <StatePanel
          variant="empty"
          title="장바구니가 비어 있어요"
          action={<Link href="/">메뉴 보기</Link>}
        />
      ) : cart.menuStatus === "loading" ? (
        <StatePanel variant="loading" title="메뉴 정보를 불러오는 중" />
      ) : cart.menuStatus !== "success" ? (
        <StatePanel
          variant="error"
          title="메뉴 정보를 불러오지 못했습니다"
          action={
            <button type="button" onClick={() => void cart.refreshMenus()}>
              다시 시도
            </button>
          }
        />
      ) : (
        <>
          <ul className={styles.items}>
            {rows.map(({ entry, menu, options, invalid, unitPrice, subtotal }) => {
              const key = cartKey(entry);
              const soldOut = menu?.soldOut || entry.menuId === soldOutId;
              return (
                <li key={key} className={styles.card}>
                  <article aria-label={menu?.name ?? "확인할 수 없는 메뉴"}>
                    <div className={styles.product}>
                      {menu ? <ProductImage key={menu.imageUrl} menu={menu} /> : null}
                      <div>
                        <h2>{menu?.name ?? "확인할 수 없는 메뉴"}</h2>
                        <ul className={styles.options}>
                          {options.map((option) => (
                            <li key={option.id}>
                              {option.group} · {option.label}{" "}
                              {option.price > 0 ? `(+${priceLabel(option.price)})` : ""}
                            </li>
                          ))}
                        </ul>
                        {invalid ? (
                          <p className={styles.error}>
                            메뉴·옵션을 확인할 수 없어요. 삭제 후 다시 담아 주세요.
                          </p>
                        ) : (
                          <p>단가 {priceLabel(unitPrice)}</p>
                        )}
                        {soldOut ? <strong className={styles.error}>품절</strong> : null}
                      </div>
                    </div>
                    <div className={styles.controls}>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => cart.store.remove(key)}
                        aria-label={`${menu?.name ?? "메뉴"} 삭제`}
                      >
                        삭제
                      </button>
                      <QuantityControl
                        value={entry.quantity}
                        min={1}
                        max={MAX_CART_QUANTITY}
                        disabled={locked || invalid || soldOut}
                        ariaLabel={`${menu?.name ?? "메뉴"} 수량`}
                        onDecrease={() => cart.store.change(key, entry.quantity - 1)}
                        onIncrease={() => cart.store.change(key, entry.quantity + 1)}
                      />
                      <strong>{invalid ? "금액 확인 필요" : priceLabel(subtotal)}</strong>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
          <Link className={styles.more} href="/">
            + 메뉴 더 담기
          </Link>
          <section className={styles.card} aria-label="주문자 정보">
            <CustomerSummary
              customer={cart.customer ?? { kind: "unknown" }}
              loyaltyEnabled={cart.loyaltyEnabled ?? false}
            />
          </section>
          <section className={styles.card} aria-label="주문 금액">
            <div className={styles.total}>
              <h2>예상 주문금액</h2>
              <strong>{rows.some((row) => row.invalid) ? "확인 필요" : priceLabel(total)}</strong>
            </div>
            <p>최종 금액과 품절 여부는 주문할 때 다시 확인해요.</p>
          </section>
          {!cart.checkout ? (
            <p role="status">지금은 주문을 진행할 수 없어요. 잠시 후 다시 시도해 주세요.</p>
          ) : null}
          {failure ? (
            <p role="alert" className={styles.error}>
              {failure}
            </p>
          ) : null}
          <BottomActionBar
            label="결제하기"
            itemCount={count}
            amountLabel={rows.some((row) => row.invalid) ? undefined : priceLabel(total)}
            disabled={blocked}
            loading={cart.submitting}
            onClick={() => {
              if (!blocked) void cart.store.checkout(cart.checkout);
            }}
          />
        </>
      )}
      {cart.storageError ? (
        <p role="alert" className={styles.error}>
          장바구니를 저장하거나 복원하지 못했어요. 브라우저 저장 설정을 확인해 주세요.
        </p>
      ) : null}
    </main>
  );
}
