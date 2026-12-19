import tokens from "./customerTokens.module.css";
import styles from "./BottomActionBar.module.css";

export interface BottomActionBarProps {
  label: string;
  amountLabel?: string;
  itemCount?: number;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  ariaLabel?: string;
  className?: string;
}

export function BottomActionBar({
  label,
  amountLabel,
  itemCount,
  disabled = false,
  loading = false,
  onClick,
  ariaLabel,
  className,
}: BottomActionBarProps) {
  const classNames = [tokens.tokens, styles.bar, className].filter(Boolean).join(" ");
  const isDisabled = disabled || loading;

  return (
    <aside className={classNames}>
      <div className={styles.inner}>
        <button
          type="button"
          className={styles.button}
          onClick={onClick}
          disabled={isDisabled}
          aria-label={ariaLabel}
          aria-busy={loading}
        >
          <span className={styles.label}>
            {loading ? "처리 중…" : label}
            {itemCount !== undefined ? ` (${itemCount}개)` : null}
          </span>
          {amountLabel ? <span className={styles.amount}>{amountLabel}</span> : null}
        </button>
      </div>
    </aside>
  );
}
