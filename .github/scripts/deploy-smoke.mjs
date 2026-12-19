// 배포 직후 운영 주소의 /api/health가 이 커밋인지 확인한다. PRODUCTION_URL, EXPECTED_SHA env를 쓴다.
// 배포 작업에서 node_modules를 지운 뒤 돌므로 외부 의존성을 쓰지 않는다.
import { pathToFileURL } from "node:url";

/** 한 번 확인하고 문제 목록을 돌려준다. */
export async function smokeOnce(baseUrl, expectedSha, fetcher = fetch) {
  const response = await fetcher(new URL("/api/health", baseUrl), {
    signal: AbortSignal.timeout(10_000),
    redirect: "manual",
  });
  const data = (await response.json().catch(() => null))?.data;
  const problems = [];
  if (response.status !== 200 || data?.ok !== true) {
    problems.push(`/api/health ${response.status}: 정상 응답이 아닙니다`);
  }
  if (data?.commit !== expectedSha) {
    problems.push(`배포 SHA가 다릅니다: ${data?.commit ?? "없음"} (기대 ${expectedSha})`);
  }
  return problems;
}

export async function smoke(baseUrl, expectedSha, options = {}) {
  const { attempts = 10, delayMs = 6_000, fetcher = fetch } = options;
  let problems = [];
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      problems = await smokeOnce(baseUrl, expectedSha, fetcher);
    } catch (error) {
      problems = [`요청 실패: ${error.message}`];
    }
    if (problems.length === 0) return problems;
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { PRODUCTION_URL: url, EXPECTED_SHA: sha } = process.env;
  if (!url || !sha) {
    console.error("PRODUCTION_URL과 EXPECTED_SHA env가 필요합니다.");
    process.exit(2);
  }
  const problems = await smoke(url, sha);
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log(`✓ 배포 확인 통과: ${sha}`);
}
