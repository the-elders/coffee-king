"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/shared/domain/errors";
import type { ErrorCode } from "@/shared/domain/errors";
import { PageHeader, StatePanel } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import { getMemberStamps, isMissingMemberSession, logIn, logOut, signUp } from "./memberApi";
import type { MemberStampsResponse } from "./memberApi";
import styles from "./MemberScreen.module.css";

type MemberState =
  { kind: "unknown" } | { kind: "guest" } | { kind: "member"; data: MemberStampsResponse };
type FormMode = "login" | "signup";

export function MemberScreen() {
  const router = useRouter();
  const [member, setMember] = useState<MemberState>({ kind: "unknown" });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ErrorCode | null>(null);
  const [formError, setFormError] = useState<ErrorCode | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<FormMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const refreshMember = useCallback(async () => {
    setLoading(true);
    const result = await getMemberStamps();
    setLoading(false);
    if (result.ok) {
      setMember({ kind: "member", data: result.data });
      setLoadError(null);
    } else if (isMissingMemberSession(result.error.code)) {
      setMember({ kind: "guest" });
      setLoadError(null);
    } else {
      setMember((current) => (current.kind === "member" ? current : { kind: "unknown" }));
      setLoadError(result.error.code);
    }
    return result;
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refreshMember(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [refreshMember]);

  const submitCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFormError(null);
    setFormNotice(null);

    try {
      const result =
        mode === "signup" ? await signUp({ email, password }) : await logIn({ email, password });
      setPassword("");
      if (!result.ok) {
        setFormError(result.error.code);
        return;
      }

      const status = await refreshMember();
      if (status.ok) {
        setFormNotice(
          mode === "signup" ? "가입한 회원 정보를 확인했어요." : "로그인 정보를 확인했어요.",
        );
      } else {
        setFormError(status.error.code);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const submitLogout = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFormError(null);
    setFormNotice(null);
    try {
      const result = await logOut();
      if (!result.ok) {
        setFormError(result.error.code);
        return;
      }
      setMember({ kind: "guest" });
      setLoadError(null);
      setEmail("");
      setPassword("");
      setFormNotice("로그아웃되었어요.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const progress = member.kind === "member" ? member.data.stampCount % 10 : 0;

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="회원·스탬프" onBack={() => router.push("/")} backLabel="메뉴로 돌아가기" />
      <div className={styles.content}>
        {loading && member.kind === "unknown" ? (
          <StatePanel variant="loading" title="회원 정보를 확인하고 있어요" />
        ) : null}
        {loadError ? (
          <StatePanel
            variant="error"
            title="회원 정보를 불러오지 못했어요"
            description={getErrorMessage(loadError)}
            action={
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => void refreshMember()}
              >
                다시 시도
              </button>
            }
          />
        ) : null}

        {member.kind === "member" ? (
          <>
            <section className={styles.card} aria-labelledby="stamp-heading">
              <h2 id="stamp-heading">스탬프 카드</h2>
              <p className={styles.stampCount}>총 {member.data.stampCount}개</p>
              <p className={styles.description}>
                주문을 수령 완료하면 유료 음료 1잔당 1개가 적립돼요.
              </p>
              <p className={styles.muted}>스탬프 10개마다 아메리카노 쿠폰이 발급돼요.</p>
              <div
                className={styles.stampGrid}
                role="img"
                aria-label={`다음 쿠폰까지 ${progress}/10 스탬프`}
              >
                {Array.from({ length: 10 }, (_, index) => (
                  <span key={index} className={styles.stamp} data-filled={index < progress}>
                    {index + 1}
                  </span>
                ))}
              </div>
            </section>

            <section className={styles.card} aria-labelledby="coupon-heading">
              <h2 id="coupon-heading">보유 쿠폰</h2>
              {member.data.coupons.length === 0 ? (
                <p className={styles.muted}>보유한 쿠폰이 없어요.</p>
              ) : (
                <ul className={styles.couponList}>
                  {member.data.coupons.map((coupon) => (
                    <li className={styles.coupon} key={coupon.id}>
                      <strong>{coupon.label}</strong>
                      <span className={styles.couponStatus}>보유 중</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className={styles.muted}>쿠폰은 보유 현황만 표시하며 주문에 사용하지 않아요.</p>
            </section>
            {formError ? (
              <p className={styles.errorText} role="alert">
                {getErrorMessage(formError)}
              </p>
            ) : null}
            {formNotice ? (
              <p className={styles.notice} role="status">
                {formNotice}
              </p>
            ) : null}
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={submitting}
              onClick={() => void submitLogout()}
            >
              {submitting ? "처리 중" : "로그아웃"}
            </button>
            <Link className={styles.textLink} href="/cart">
              장바구니로 돌아가기
            </Link>
          </>
        ) : null}

        {!loading && member.kind !== "member" ? (
          <>
            <section className={styles.card} aria-labelledby="member-form-heading">
              <h2 id="member-form-heading">{mode === "login" ? "회원 로그인" : "회원가입"}</h2>
              <p className={styles.description}>로그인하지 않아도 비회원으로 주문할 수 있어요.</p>
              <div className={styles.modeSwitch} role="group" aria-label="회원 메뉴 선택">
                <button
                  type="button"
                  className={styles.modeButton}
                  aria-pressed={mode === "login"}
                  disabled={submitting}
                  onClick={() => {
                    setMode("login");
                    setPassword("");
                    setFormError(null);
                  }}
                >
                  로그인
                </button>
                <button
                  type="button"
                  className={styles.modeButton}
                  aria-pressed={mode === "signup"}
                  disabled={submitting}
                  onClick={() => {
                    setMode("signup");
                    setPassword("");
                    setFormError(null);
                  }}
                >
                  회원가입
                </button>
              </div>
              <form className={styles.form} onSubmit={(event) => void submitCredentials(event)}>
                <label className={styles.field}>
                  이메일
                  <input
                    className={styles.input}
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    disabled={submitting}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  비밀번호
                  <input
                    className={styles.input}
                    type="password"
                    name="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    required
                    value={password}
                    disabled={submitting}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                {loadError ? (
                  <p className={styles.errorText} role="alert">
                    {getErrorMessage(loadError)}
                  </p>
                ) : null}
                {formError ? (
                  <p className={styles.errorText} role="alert">
                    {getErrorMessage(formError)}
                  </p>
                ) : null}
                {formNotice ? (
                  <p className={styles.notice} role="status">
                    {formNotice}
                  </p>
                ) : null}
                <button className={styles.primaryButton} type="submit" disabled={submitting}>
                  {submitting ? "처리 중" : mode === "login" ? "로그인" : "회원가입"}
                </button>
              </form>
            </section>
            <Link className={styles.textLink} href="/">
              비회원으로 메뉴 보기
            </Link>
          </>
        ) : null}
      </div>
    </main>
  );
}
