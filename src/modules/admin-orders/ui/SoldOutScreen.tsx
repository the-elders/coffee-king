"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage, type ErrorCode } from "@/shared/domain/errors";
import { StatePanel } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import type { AdminMenu } from "../domain/soldOut";
import { getAdminMenus, isAdminSessionError, setSoldOut } from "./adminApi";
import styles from "./SoldOutScreen.module.css";

export function SoldOutScreen() {
  const router = useRouter();
  const [menus, setMenus] = useState<AdminMenu[] | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [uncertainMenu, setUncertainMenu] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const busy = useRef(false);
  const active = useRef(true);

  const load = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    void getAdminMenus().then((result) => {
      busy.current = false;
      if (!active.current) return;
      if (result.ok) {
        setMenus(result.data.menus);
        setError(null);
      } else if (isAdminSessionError(result.error.code)) {
        setMenus(null);
        router.replace("/admin/login?reason=session");
      } else {
        setMenus(null);
        setError(result.error.code);
      }
      setLoading(false);
    });
  }, [router]);

  useEffect(() => {
    active.current = true;
    void load();
    return () => {
      active.current = false;
    };
  }, [load]);

  async function toggle(menu: AdminMenu) {
    if (busy.current) return;
    busy.current = true;
    setPending(menu.id);
    setError(null);
    const result = await setSoldOut(menu.id, !menu.soldOut);
    if (!active.current) {
      busy.current = false;
      return;
    }
    if (result.ok) {
      setMenus(
        (current) =>
          current?.map((item) =>
            item.id === menu.id ? { ...item, soldOut: result.data.soldOut } : item,
          ) ?? null,
      );
    } else if (isAdminSessionError(result.error.code)) {
      setMenus(null);
      router.replace("/admin/login?reason=session");
    } else if (result.error.code === "INTERNAL_ERROR") {
      setMenus(null);
      setUncertainMenu(menu.name);
    } else {
      setMenus(null);
      setError(result.error.code);
    }
    setPending(null);
    busy.current = false;
  }

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <header className={styles.header}>
        <h1>품절 관리</h1>
        <Link href="/admin">주문판으로</Link>
      </header>
      {loading ? (
        <StatePanel variant="loading" title="메뉴 불러오는 중" />
      ) : uncertainMenu ? (
        <SoldOutUncertain menuName={uncertainMenu} />
      ) : error ? (
        <StatePanel
          variant="error"
          title="메뉴 상태를 확인하지 못했어요"
          description={getErrorMessage(error)}
          action={
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void load();
              }}
            >
              다시 시도
            </button>
          }
        />
      ) : menus?.length === 0 ? (
        <StatePanel variant="empty" title="등록된 메뉴가 없어요" />
      ) : (
        <ul className={styles.list}>
          {menus?.map((menu) => (
            <li key={menu.id} className={styles.item}>
              <div>
                <strong>{menu.name}</strong>
                <span className={styles.status} data-sold-out={menu.soldOut}>
                  {menu.soldOut ? "품절" : "판매 중"}
                </span>
              </div>
              <button
                type="button"
                disabled={pending !== null}
                aria-label={`${menu.name} ${menu.soldOut ? "판매 재개" : "품절로 변경"}`}
                onClick={() => void toggle(menu)}
              >
                {pending === menu.id ? "처리 중…" : menu.soldOut ? "판매 재개" : "품절로 변경"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export function SoldOutUncertain({ menuName }: { menuName: string }) {
  return (
    <StatePanel
      variant="error"
      title="품절 변경 결과를 확인할 수 없어요"
      description={`${menuName}의 변경 요청이 아직 처리 중일 수 있어요. 관리자에게 상태 확인을 요청해 주세요.`}
      action={<Link href="/admin">주문판으로</Link>}
    />
  );
}
