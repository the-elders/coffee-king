import tokens from "./customerTokens.module.css";
import styles from "./SyncBanner.module.css";

export interface SyncBannerProps {
  lastUpdatedLabel?: string;
  message?: string;
  isRefreshing?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function SyncBanner({
  lastUpdatedLabel,
  message = "업데이트가 끊겼어요",
  isRefreshing = false,
  onRetry,
  retryLabel = "다시 시도",
  className,
}: SyncBannerProps) {
  const classNames = [tokens.tokens, styles.banner, className].filter(Boolean).join(" ");

  return (
    <div className={classNames} role="status" aria-live="polite" aria-busy={isRefreshing}>
      <div className={styles.copy}>
        <strong>{isRefreshing ? "갱신 중" : message}</strong>
        {lastUpdatedLabel ? <span>마지막 갱신: {lastUpdatedLabel}</span> : null}
      </div>
      {onRetry ? (
        <button type="button" className={styles.retry} onClick={onRetry} disabled={isRefreshing}>
          {isRefreshing ? "갱신 중…" : retryLabel}
        </button>
      ) : null}
    </div>
  );
}
