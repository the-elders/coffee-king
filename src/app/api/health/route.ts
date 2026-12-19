// 배포 확인용. 공개해도 되는 값(커밋 SHA)만 돌려준다(docs/04-api-contract.md).
import { checkDatabaseHealth } from "@/shared/server/health";
import { successResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

export const GET = withErrorHandling(async () => {
  const commit = process.env.APP_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null;
  const ok = await checkDatabaseHealth();
  if (!ok) return successResponse({ ok: false, commit }, { status: 503 });
  return successResponse({ ok: true, commit });
});
