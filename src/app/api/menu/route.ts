import { getMenuList } from "@/modules/menu/server";
import { successResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

export const GET = withErrorHandling(async () => successResponse(await getMenuList()));
