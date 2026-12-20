"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getErrorMessage, type ErrorCode } from "@/shared/domain/errors";
import { StatePanel } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import { isAdminSessionError, resetDemo } from "./adminApi";
import styles from "./DemoResetScreen.module.css";

export function DemoResetScreen() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const active = useRef(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [outcome, setOutcome] = useState<"ready" | "success" | "uncertain">("ready");

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function confirmReset() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    const result = await resetDemo();
    if (!active.current) return;
    busy.current = false;
    setPending(false);
    if (result.ok) {
      dialog.current?.close();
      setOutcome("success");
    } else if (isAdminSessionError(result.error.code)) {
      dialog.current?.close();
      router.replace("/admin/login?reason=session");
    } else if (result.error.code === "INTERNAL_ERROR") {
      dialog.current?.close();
      setOutcome("uncertain");
    } else {
      setError(result.error.code);
    }
  }

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <header className={styles.header}>
        <h1>시연 초기화</h1>
        <Link href="/admin">주문판으로</Link>
      </header>
      {outcome === "success" ? (
        <section className={styles.panel} role="status">
          <h2>초기화가 완료됐어요</h2>
          <Link className={styles.linkButton} href="/admin">
            주문판으로
          </Link>
        </section>
      ) : outcome === "uncertain" ? (
        <StatePanel
          variant="error"
          title="초기화 결과를 확인할 수 없어요"
          description="초기화가 처리 중이거나 완료됐을 수 있어요. 시연 상태를 확인해 주세요."
          action={<Link href="/admin">주문판으로</Link>}
        />
      ) : (
        <section className={styles.panel}>
          <p>시연 데이터를 초기 상태로 되돌립니다.</p>
          <p>승인 확인 중이거나 취소 처리 중인 주문은 먼저 주문판에서 재확인해 주세요.</p>
          <button
            type="button"
            className={styles.danger}
            onClick={() => {
              setError(null);
              dialog.current?.showModal();
            }}
          >
            시연 초기화
          </button>
        </section>
      )}
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="reset-title"
        aria-describedby="reset-description"
        onCancel={(event) => {
          if (busy.current) event.preventDefault();
        }}
      >
        <h2 id="reset-title">시연 데이터를 초기화할까요?</h2>
        <p id="reset-description">초기화한 데이터는 되돌릴 수 없습니다.</p>
        <h3>삭제·초기화</h3>
        <p>
          주문과 항목, 결제 시도와 결제 로그, 비회원 토큰, 스탬프와 쿠폰을 삭제합니다. 품절을
          해제하고 당일 주문번호를 초기화합니다.
        </p>
        <h3>유지</h3>
        <p>메뉴와 옵션, 관리자와 회원 계정은 유지합니다.</p>
        <p>승인 확인 중이거나 취소 처리 중인 주문은 먼저 재확인해 주세요.</p>
        {error ? (
          <p role="alert" className={styles.error}>
            {getErrorMessage(error)}
          </p>
        ) : null}
        <div className={styles.actions}>
          <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>
            취소
          </button>
          <button
            type="button"
            className={styles.danger}
            disabled={pending}
            onClick={() => void confirmReset()}
          >
            {pending ? "초기화 중…" : error ? "다시 시도" : "초기화 확인"}
          </button>
        </div>
      </dialog>
    </main>
  );
}
