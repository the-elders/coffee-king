"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getErrorMessage } from "@/shared/domain/errors";
import tokens from "@/shared/ui/customerTokens.module.css";
import { BottomActionBar, PageHeader, QuantityControl, StatePanel } from "@/shared/ui";
import {
  calculateMenuTotal,
  getDefaultOptionSelections,
  isMenuSelectionValid,
  MAX_MENU_QUANTITY,
} from "../domain/menu";
import type { MenuItem, MenuLoadState, MenuOptionGroup, SelectedOptions } from "../domain/menu";
import styles from "./MenuScreen.module.css";

export interface MenuScreenProps {
  menus: readonly MenuItem[];
  dataSource?: "fixture" | "api";
  status?: MenuLoadState;
  onRetry?: () => void;
  onAdd?: (menu: MenuItem, selections: SelectedOptions, quantity: number) => boolean;
  cartBar?: ReactNode;
  cartReady?: boolean;
  loyaltyEnabled?: boolean;
}

const formatPrice = (price: number) => `${new Intl.NumberFormat("ko-KR").format(price)}원`;

const joinClassNames = (...classNames: Array<string | false | undefined>) =>
  classNames.filter(Boolean).join(" ");

function MenuStatePanel({
  status,
  menus,
  onRetry = () => window.location.reload(),
}: Pick<MenuScreenProps, "status" | "menus" | "onRetry">) {
  const variant = status === "success" && menus.length === 0 ? "empty" : status;

  if (!variant || variant === "success") {
    return null;
  }

  const copy = {
    loading: {
      title: "메뉴 불러오는 중",
      description: "잠시만 기다려 주세요.",
    },
    empty: {
      title: "판매 중인 메뉴가 없어요",
      description: "잠시 후 다시 확인해 주세요.",
    },
    error: {
      title: "메뉴를 불러오지 못했어요",
      description: getErrorMessage("INTERNAL_ERROR"),
    },
  }[variant];

  return (
    <StatePanel
      variant={variant}
      title={copy.title}
      description={copy.description}
      action={
        variant === "error" ? (
          <button type="button" onClick={onRetry}>
            다시 시도
          </button>
        ) : null
      }
    />
  );
}

export function ProductImage({ menu }: { menu: MenuItem }) {
  const [failed, setFailed] = useState(false);
  const src = menu.imageUrl?.trim();

  return (
    <div className={styles.productImage}>
      {src && !failed ? (
        <Image
          src={src}
          alt={menu.name}
          fill
          sizes="(max-width: 380px) 76px, 92px"
          unoptimized={!src.startsWith("/")}
          onError={() => setFailed(true)}
        />
      ) : (
        <svg
          role="img"
          aria-label={`${menu.name} 상품 이미지 없음`}
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8" cy="8" r="1.5" />
          <path d="m3 17 5-5 4 4 4-5 5 5" />
        </svg>
      )}
    </div>
  );
}

function OptionGroup({
  group,
  selectedOptionIds,
  onChange,
}: {
  group: MenuOptionGroup;
  selectedOptionIds: readonly string[];
  onChange: (group: MenuOptionGroup, optionId: string) => void;
}) {
  return (
    <fieldset className={styles.optionGroup}>
      <legend>{group.title}</legend>
      <div className={styles.optionList}>
        {group.options.map((option) => {
          const selected = selectedOptionIds.includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              className={joinClassNames(styles.optionButton, selected && styles.optionSelected)}
              aria-pressed={selected}
              onClick={() => onChange(group, option.id)}
            >
              <span>{option.label}</span>
              <span>{option.price > 0 ? `+${formatPrice(option.price)}` : "기본"}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function MenuScreen({
  menus,
  dataSource,
  status = "success",
  onRetry,
  onAdd,
  cartBar,
  cartReady = false,
  loyaltyEnabled = false,
}: MenuScreenProps) {
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<SelectedOptions>({});
  const [quantity, setQuantity] = useState(1);
  const selectedMenu = menus.find((menu) => menu.id === selectedMenuId);
  const hasMenu = status === "success" && menus.length > 0;
  const selectedTotal = useMemo(
    () => (selectedMenu ? calculateMenuTotal(selectedMenu, selectedOptions, quantity) : 0),
    [quantity, selectedMenu, selectedOptions],
  );

  const selectMenu = (menu: MenuItem) => {
    if (menu.soldOut) {
      return;
    }

    setSelectedMenuId(menu.id);
    setSelectedOptions(getDefaultOptionSelections(menu));
    setQuantity(1);
  };

  const changeOption = (group: MenuOptionGroup, optionId: string) => {
    setSelectedOptions((current) => {
      const selected = [...(current[group.id] ?? [])];

      if (group.selection === "single") {
        return { ...current, [group.id]: [optionId] };
      }

      const next = selected.includes(optionId)
        ? selected.filter((selectedId) => selectedId !== optionId)
        : [...selected, optionId];

      return { ...current, [group.id]: next };
    });
  };

  return (
    <main className={joinClassNames(tokens.tokens, styles.page)} data-source={dataSource}>
      <div className={styles.content}>
        <PageHeader
          title="메뉴"
          rightSlot={
            <nav className={styles.headerLinks} aria-label="고객 메뉴">
              <Link className={styles.ordersLink} href="/orders">
                내 주문
              </Link>
              {loyaltyEnabled ? (
                <Link className={styles.ordersLink} href="/member">
                  회원
                </Link>
              ) : null}
            </nav>
          }
        />
        <div className={styles.introduction}>
          <p className={styles.eyebrow}>COFFEE KING</p>
          <h2>원하는 메뉴를 골라 주세요</h2>
          <p>메뉴를 선택하면 옵션과 수량을 정할 수 있어요.</p>
        </div>

        <MenuStatePanel status={status} menus={menus} onRetry={onRetry} />

        {hasMenu ? (
          <>
            <ol className={styles.menuList} aria-label="메뉴 목록">
              {menus.map((menu) => {
                const selected = selectedMenuId === menu.id;

                return (
                  <li key={menu.id}>
                    <article
                      className={joinClassNames(
                        styles.menuCard,
                        selected && styles.menuCardSelected,
                        menu.soldOut && styles.menuCardSoldOut,
                      )}
                    >
                      <div className={styles.menuCopy}>
                        <div className={styles.menuHeading}>
                          <h3>{menu.name}</h3>
                          {menu.soldOut ? <span className={styles.soldOutBadge}>품절</span> : null}
                        </div>
                        <p>{menu.description}</p>
                        <strong>{formatPrice(menu.price)}</strong>
                        <button
                          type="button"
                          className={styles.selectButton}
                          disabled={menu.soldOut}
                          aria-pressed={selected}
                          onClick={() => selectMenu(menu)}
                        >
                          {menu.soldOut ? "품절" : selected ? "선택됨" : "메뉴 선택"}
                        </button>
                      </div>
                      <ProductImage key={menu.imageUrl} menu={menu} />
                    </article>
                  </li>
                );
              })}
            </ol>

            {selectedMenu && !selectedMenu.soldOut ? (
              <section className={styles.selectionPanel} aria-labelledby="menu-selection-title">
                <div className={styles.selectionHeader}>
                  <div>
                    <p className={styles.eyebrow}>선택한 메뉴</p>
                    <h2 id="menu-selection-title">{selectedMenu.name}</h2>
                  </div>
                  <button
                    type="button"
                    className={styles.closeButton}
                    onClick={() => setSelectedMenuId(null)}
                    aria-label="메뉴 선택 닫기"
                  >
                    ×
                  </button>
                </div>
                <p className={styles.selectionDescription}>{selectedMenu.description}</p>
                <div className={styles.optionGroups}>
                  {selectedMenu.optionGroups.map((group) => (
                    <OptionGroup
                      key={group.id}
                      group={group}
                      selectedOptionIds={selectedOptions[group.id] ?? []}
                      onChange={changeOption}
                    />
                  ))}
                </div>
                <div className={styles.quantityRow}>
                  <span>수량</span>
                  <QuantityControl
                    value={quantity}
                    min={1}
                    max={MAX_MENU_QUANTITY}
                    onDecrease={() => setQuantity((current) => Math.max(1, current - 1))}
                    onIncrease={() =>
                      setQuantity((current) => Math.min(MAX_MENU_QUANTITY, current + 1))
                    }
                    ariaLabel={`${selectedMenu.name} 수량`}
                  />
                </div>
                <div className={styles.selectionTotal}>
                  <span>선택 금액</span>
                  <strong>{formatPrice(selectedTotal)}</strong>
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>

      {selectedMenu ? (
        <BottomActionBar
          label="장바구니 담기"
          itemCount={quantity}
          disabled={
            !cartReady ||
            !onAdd ||
            selectedMenu.soldOut ||
            status !== "success" ||
            !isMenuSelectionValid(selectedMenu, selectedOptions)
          }
          amountLabel={formatPrice(selectedTotal)}
          onClick={() => {
            if (
              status === "success" &&
              !selectedMenu.soldOut &&
              isMenuSelectionValid(selectedMenu, selectedOptions) &&
              onAdd?.(selectedMenu, selectedOptions, quantity)
            )
              setSelectedMenuId(null);
          }}
          ariaLabel="장바구니 담기"
        />
      ) : (
        cartBar
      )}
    </main>
  );
}
