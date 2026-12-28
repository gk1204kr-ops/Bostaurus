import "server-only";
import { randomUUID } from "node:crypto";
import type { NextResponse } from "next/server";
import { Prisma } from "@/server/db/types";
import { apiFailure } from "./response";
import { logRequest } from "./logger";

// Transport only: no permission inference or implied authorization.
// Public endpoints use this transport directly; sensitive routes use protectedRoute.
export function withApiHandler(
  route: string,
  handler: (request: Request, requestId: string) => Promise<NextResponse>,
) {
  return async (request: Request) => {
    const requestId = randomUUID(); // Caller IDs are deliberately ignored.
    const started = performance.now();
    let response: NextResponse;
    try {
      response = await handler(request, requestId);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AppError"))
        console.error(
          JSON.stringify({
            event: "api.request.failed",
            requestId,
            route,
            errorType: error instanceof Error ? error.name : "UnknownError",
            ...(error instanceof Prisma.PrismaClientKnownRequestError
              ? { errorCode: error.code }
              : {}),
          }),
        );
      response = apiFailure(error, requestId);
    }
    response.headers.set("x-request-id", requestId);
    response.headers.set("cache-control", "no-store");
    logRequest({
      requestId,
      route,
      method: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].includes(request.method)
        ? request.method
        : "OTHER",
      status: response.status,
      durationMs: Math.max(0, Math.round(performance.now() - started)),
    });
    return response;
  };
}
