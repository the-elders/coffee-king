// 배포 확인용. 공개해도 되는 값(커밋 SHA)만 돌려준다.
// 임시 구현: 공통 헬퍼(successResponse)가 공통 기반 PR에서 들어오기 전이라 Response.json을 직접 쓴다.
export function GET() {
  const commit = process.env.APP_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null;
  return Response.json(
    { data: { ok: true, commit } },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
