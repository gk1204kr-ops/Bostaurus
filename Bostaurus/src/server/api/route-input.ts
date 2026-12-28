import { pageSchema } from "@/server/modules/access/schemas";
import { parseInput } from "./validation";
export function pagination(request: Request) {
  return parseInput(pageSchema, Object.fromEntries(new URL(request.url).searchParams));
}
export function resourceId(request: Request, trailing = 0) {
  return decodeURIComponent(new URL(request.url).pathname.split("/").at(-1 - trailing) ?? "");
}
