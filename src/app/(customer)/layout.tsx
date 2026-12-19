import type { ReactNode } from "react";
import tokens from "@/shared/ui/customerTokens.module.css";
import styles from "./layout.module.css";

export default function CustomerLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <div className={`${tokens.tokens} ${styles.shell}`}>{children}</div>;
}
