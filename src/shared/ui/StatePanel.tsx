import type { ReactNode } from "react";
import tokens from "./customerTokens.module.css";
import styles from "./StatePanel.module.css";

export type StatePanelVariant = "loading" | "empty" | "error";

export interface StatePanelProps {
  variant: StatePanelVariant;
  title: string;
  description?: string;
  action?: ReactNode;
  ariaLive?: "polite" | "assertive" | "off";
  className?: string;
}

export function StatePanel({
  variant,
  title,
  description,
  action,
  ariaLive = variant === "error" ? "assertive" : "polite",
  className,
}: StatePanelProps) {
  const classNames = [tokens.tokens, styles.panel, className].filter(Boolean).join(" ");

  return (
    <section
      className={classNames}
      data-variant={variant}
      aria-live={ariaLive}
      aria-busy={variant === "loading"}
      role={variant === "error" ? "alert" : "status"}
    >
      <span className={styles.icon} aria-hidden="true">
        {variant === "error" ? "!" : variant === "empty" ? "–" : null}
      </span>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  );
}
