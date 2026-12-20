import { addCartEntry, cartKey, changeCartQuantity, readCart, writeCart } from "../domain/cart";
import type { CartEntry } from "../domain/cart";

export type CheckoutResult =
  | { ok: true; orderId: string; amount: number }
  | { ok: false; reason: "sold-out"; menuId: string }
  | { ok: false; reason: "unavailable" | "unauthenticated" | "failed" | "uncertain" };

// 주문 API와 결제 모듈을 연결할 때 사용하는 UI 경계. HTTP 요청 스키마가 아니다.
export type CheckoutPort = (items: readonly CartEntry[]) => Promise<CheckoutResult>;
type StoragePort = Pick<Storage, "getItem" | "setItem">;
type Snapshot = {
  items: readonly CartEntry[];
  ready: boolean;
  storageError: boolean;
  limitError: boolean;
  submitting: boolean;
  submitted: boolean;
  checkoutResult: CheckoutResult | null;
};
const initial: Snapshot = {
  items: [],
  ready: false,
  storageError: false,
  limitError: false,
  submitting: false,
  submitted: false,
  checkoutResult: null,
};

export function createCartStore(storageKey: string, getStorage: () => StoragePort) {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const update = (patch: Partial<Snapshot>) => {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => listener());
  };
  const load = () => {
    if (snapshot.submitting || snapshot.submitted) return;
    try {
      const result = readCart(getStorage().getItem(storageKey));
      update({ items: result.ok ? result.items : [], ready: true, storageError: !result.ok });
    } catch {
      update({ ready: true, storageError: true });
    }
  };
  const save = (items: CartEntry[]) => {
    let storageError = false;
    try {
      getStorage().setItem(storageKey, writeCart(items));
    } catch {
      storageError = true;
    }
    update({ items, storageError, limitError: false, checkoutResult: null });
    return true;
  };
  const locked = () => !snapshot.ready || snapshot.submitting || snapshot.submitted;
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    add(entry: CartEntry) {
      if (locked()) return false;
      const next = addCartEntry(snapshot.items, entry);
      if (!next) {
        update({ limitError: true });
        return false;
      }
      return save(next);
    },
    change(key: string, quantity: number) {
      if (locked()) return;
      const next = changeCartQuantity(snapshot.items, key, quantity);
      if (next) save(next);
    },
    remove(key: string) {
      if (!locked()) save(snapshot.items.filter((item) => cartKey(item) !== key));
    },
    async checkout(port?: CheckoutPort) {
      if (locked() || snapshot.items.length === 0 || snapshot.storageError) return;
      if (!port) {
        update({ checkoutResult: { ok: false, reason: "unavailable" } });
        return;
      }
      update({ submitting: true, checkoutResult: null });
      let result: CheckoutResult;
      try {
        const items = snapshot.items.map(({ menuId, optionIds, quantity }) => ({
          menuId,
          optionIds: [...optionIds],
          quantity,
        }));
        result = await port(items);
      } catch {
        result = { ok: false, reason: "uncertain" };
      }
      update({
        submitting: false,
        submitted: result.ok || result.reason === "uncertain",
        checkoutResult: result,
      });
    },
  };
}
