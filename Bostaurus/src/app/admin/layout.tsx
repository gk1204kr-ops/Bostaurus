import type { ReactNode } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { requirePageAccess } from "@/server/auth/http";
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await requirePageAccess("DASHBOARD:VIEW");
  return <AdminShell actor={actor}>{children}</AdminShell>;
}
