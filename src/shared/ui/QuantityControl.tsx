import tokens from "./customerTokens.module.css";
import styles from "./QuantityControl.module.css";

export interface QuantityControlProps {
  value: number;
  min: number;
  max: number;
  onDecrease: () => void;
  onIncrease: () => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function QuantityControl({
  value,
  min,
  max,
  onDecrease,
  onIncrease,
  ariaLabel = "수량",
  disabled = false,
  className,
}: QuantityControlProps) {
  const classNames = [tokens.tokens, styles.control, className].filter(Boolean).join(" ");

  return (
    <div className={classNames} role="group" aria-label={ariaLabel}>
      <button
        type="button"
        className={styles.button}
        onClick={onDecrease}
        disabled={disabled || value <= min}
        aria-label={`${ariaLabel} 줄이기`}
      >
        −
      </button>
      <output className={styles.value} aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className={styles.button}
        onClick={onIncrease}
        disabled={disabled || value >= max}
        aria-label={`${ariaLabel} 늘리기`}
      >
        +
      </button>
    </div>
  );
}
