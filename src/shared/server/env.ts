/**
 * 서버 환경 변수 검증(AGENTS.md 「경계 규칙」, docs/05-security.md SEC-11).
 * 결제 어댑터는 이 파일 한 곳에서 고른다.
 */
import "server-only";

export type PaymentProvider = "fake" | "toss";

export interface ServerEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  appOrigin: string;
  paymentProvider: PaymentProvider;
  tossSecretKey?: string;
  featureLoyalty: boolean;
  /** PAYMENT_PROVIDER=fake이고 NODE_ENV가 development·test이며 Vercel이 아닐 때만 true(SEC-11). */
  isFakePaymentEnabled: boolean;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`환경 변수 ${name}이(가) 없습니다`);
  return value;
}

function isPaymentProvider(value: string): value is PaymentProvider {
  return value === "fake" || value === "toss";
}

export function getServerEnv(): ServerEnv {
  const supabaseUrl = required("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseAnonKey = required("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const supabaseServiceRoleKey = required("SUPABASE_SERVICE_ROLE_KEY");
  const appOrigin = required("APP_ORIGIN");
  const paymentProviderRaw = required("PAYMENT_PROVIDER");
  if (!isPaymentProvider(paymentProviderRaw)) {
    throw new Error("환경 변수 PAYMENT_PROVIDER는 fake 또는 toss여야 합니다");
  }
  const paymentProvider = paymentProviderRaw;
  const tossSecretKey = process.env.TOSS_SECRET_KEY;
  if (paymentProvider === "toss" && !tossSecretKey) {
    throw new Error("환경 변수 TOSS_SECRET_KEY이(가) 없습니다");
  }
  const featureLoyalty = process.env.FEATURE_LOYALTY === "1";
  const isFakePaymentEnabled =
    paymentProvider === "fake" &&
    (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
    !process.env.VERCEL &&
    !process.env.VERCEL_ENV &&
    !process.env.VERCEL_TARGET_ENV;

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    appOrigin,
    paymentProvider,
    tossSecretKey,
    featureLoyalty,
    isFakePaymentEnabled,
  };
}
