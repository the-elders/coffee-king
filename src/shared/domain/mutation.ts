/** 변경 요청 클라이언트가 보낼 헤더(docs/04-api-contract.md 「guard」). withMutationGuard가 서버에서 검사한다. */
export function mutationHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-coffee-king": "1",
  };
}
