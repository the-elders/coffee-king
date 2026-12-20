"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ErrorCode } from "@/shared/domain/errors";
import tokens from "@/shared/ui/customerTokens.module.css";
import { logInAdmin, loginErrorMessage } from "./adminApi";
import styles from "./AdminLogin.module.css";

export function AdminLoginScreen({ sessionExpired = false }: { sessionExpired?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const submittingRef = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    const result = await logInAdmin({ email, password });
    if (result.ok) {
      router.replace("/admin");
      return;
    }
    submittingRef.current = false;
    setSubmitting(false);
    setError(result.error.code);
  }

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      {/* method="post": 스크립트가 붙기 전에 제출해도 비밀번호가 주소에 남지 않는다. */}
      <form className={styles.form} method="post" noValidate onSubmit={submit}>
        <h1>관리자 로그인</h1>
        {sessionExpired && !error ? (
          <p className={styles.notice} role="status">
            다시 로그인해 주세요. 로그인이 만료됐거나 권한이 없어요.
          </p>
        ) : null}
        <label>
          이메일
          <input
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          비밀번호
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? (
          <p className={styles.error} role="alert">
            {loginErrorMessage(error)}
          </p>
        ) : null}
        <button type="submit" disabled={submitting}>
          {submitting ? "로그인 중…" : "로그인"}
        </button>
      </form>
    </main>
  );
}
