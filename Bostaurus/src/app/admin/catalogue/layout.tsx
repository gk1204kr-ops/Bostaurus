import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { requirePageAccess } from "@/server/auth/http";
import { canSeeAdminPage } from "@/contracts/admin-navigation";

export default async function CatalogueLayout({ children }: { children: ReactNode }) {
  const actor = await requirePageAccess("CATALOGUE:VIEW");
  if (!canSeeAdminPage(actor, "/admin/catalogue/tests")) notFound();
  return children;
}
