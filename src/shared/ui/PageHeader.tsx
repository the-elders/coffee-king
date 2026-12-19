import type { ReactNode } from "react";
import tokens from "./customerTokens.module.css";
import styles from "./PageHeader.module.css";

export interface PageHeaderProps {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  rightSlot?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  onBack,
  backLabel = "이전 페이지",
  rightSlot,
  className,
}: PageHeaderProps) {
  const classNames = [tokens.tokens, styles.header, className].filter(Boolean).join(" ");

  return (
    <header className={classNames}>
      <div className={styles.leading}>
        {onBack ? (
          <button type="button" className={styles.back} onClick={onBack} aria-label={backLabel}>
            <span aria-hidden="true">‹</span>
          </button>
        ) : null}
      </div>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.trailing}>{rightSlot}</div>
    </header>
  );
}
