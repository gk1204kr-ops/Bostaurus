/** Presentation only. Never use this configuration for authorization. */
export const isPhase1ClientDemo = process.env.NEXT_PUBLIC_CLIENT_DEMO_PHASE === "1";

const phase1AdminPaths = [
  "/admin",
  "/admin/customers",
  "/admin/staff",
  "/admin/zones",
  "/admin/service-areas",
  "/admin/catalogue/categories",
  "/admin/catalogue/sample-types",
  "/admin/catalogue/tests",
  "/admin/catalogue/parameters",
  "/admin/catalogue/packages",
];

export function isAdminDemoLinkVisible(href: string, phase1 = isPhase1ClientDemo) {
  return !phase1 || phase1AdminPaths.includes(href);
}
