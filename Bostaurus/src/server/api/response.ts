import "server-only";
import { NextResponse } from "next/server";
import type { ApiFailure, ApiSuccess } from "@/contracts/api";
import { mapError } from "./errors";

export function apiSuccess<T, M = never>(data: T, options: { status?: number; meta?: M } = {}) {
  const body: ApiSuccess<T, M> = {
    success: true,
    data,
    ...(options.meta === undefined ? {} : { meta: options.meta }),
  };
  return NextResponse.json(body, { status: options.status ?? 200 });
}
export function apiFailure(error: unknown, requestId: string) {
  const { status, ...safe } = mapError(error);
  return NextResponse.json<ApiFailure>(
    { success: false, error: { ...safe, requestId } },
    { status },
  );
}
