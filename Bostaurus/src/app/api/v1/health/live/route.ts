import { withApiHandler } from "@/server/api/handler";
import { apiSuccess } from "@/server/api/response";
import { getLiveness } from "@/server/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = withApiHandler("/api/v1/health/live", async () => apiSuccess(getLiveness()));
