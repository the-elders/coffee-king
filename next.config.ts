import type { NextConfig } from "next";

// 보안 헤더 3종(docs/05-security.md). COOP는 결제 팝업과 충돌해 넣지 않는다.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  // AGENTS.md는 사람이 관리한다. next dev·build가 내용을 덧붙이거나 멈추지 않게 끈다.
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: securityHeaders }]);
  },
};

export default nextConfig;
