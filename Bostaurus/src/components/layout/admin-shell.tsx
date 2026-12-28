"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { AccessDto } from "@/contracts/access";
import { canSeeAdminPage } from "@/contracts/admin-navigation";
import { LogoutButton } from "@/components/access/logout-button";
import { Brand } from "./brand";
import { Icon, type IconName } from "@/components/ui/icon";
import { statusLabel } from "@/components/ui/status-badge";

type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  permission?: string;
  superOnly?: boolean;
};
const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", icon: "dashboard" },
      {
        label: "Analytics",
        href: "/admin/analytics",
        icon: "analytics",
        permission: "ANALYTICS:VIEW",
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        label: "Customers",
        href: "/admin/customers",
        icon: "customers",
        permission: "BOOKING:VIEW",
      },
      { label: "Bookings", href: "/admin/bookings", icon: "bookings", permission: "BOOKING:VIEW" },
      {
        label: "Pickup requests",
        href: "/admin/pickup-requests",
        icon: "pickup",
        permission: "LOGISTICS:VIEW",
      },
      {
        label: "Shipments",
        href: "/admin/shipments",
        icon: "shipments",
        permission: "LOGISTICS:VIEW",
      },
      { label: "Samples", href: "/admin/samples", icon: "samples", permission: "SAMPLE:INTAKE" },
      {
        label: "Lab intake",
        href: "/admin/lab-intake",
        icon: "intake",
        permission: "SAMPLE:INTAKE",
      },
    ],
  },
  {
    label: "Laboratory",
    items: [
      {
        label: "Work queue",
        href: "/admin/laboratory",
        icon: "laboratory",
        permission: "LAB_TEST:VIEW",
      },
      { label: "Reports", href: "/admin/reports", icon: "reports", permission: "REPORT:VIEW" },
    ],
  },
  {
    label: "Commercial",
    items: [
      { label: "Payments", href: "/admin/payments", icon: "payments", permission: "PAYMENT:VIEW" },
    ],
  },
  {
    label: "Catalogue",
    items: [
      {
        label: "Categories",
        href: "/admin/catalogue/categories",
        icon: "categories",
        permission: "CATALOGUE:VIEW",
      },
      {
        label: "Sample types",
        href: "/admin/catalogue/sample-types",
        icon: "samples",
        permission: "CATALOGUE:VIEW",
      },
      {
        label: "Tests",
        href: "/admin/catalogue/tests",
        icon: "laboratory",
        permission: "CATALOGUE:VIEW",
      },
      {
        label: "Parameters",
        href: "/admin/catalogue/parameters",
        icon: "parameters",
        permission: "CATALOGUE:VIEW",
      },
      {
        label: "Packages",
        href: "/admin/catalogue/packages",
        icon: "packages",
        permission: "PACKAGE:VIEW",
      },
      {
        label: "Pricing",
        href: "/admin/catalogue/pricing",
        icon: "payments",
        permission: "PRICING:VIEW",
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Zones",
        href: "/admin/zones",
        icon: "zones",
        permission: "ZONE:VIEW",
        superOnly: true,
      },
      {
        label: "Service areas",
        href: "/admin/service-areas",
        icon: "zones",
        permission: "SERVICEABILITY:VIEW",
      },
      {
        label: "Staff & access",
        href: "/admin/staff",
        icon: "customers",
        permission: "STAFF:VIEW",
        superOnly: true,
      },
      {
        label: "Audit log",
        href: "/admin/audit",
        icon: "audit",
        permission: "AUDIT:VIEW",
        superOnly: true,
      },
    ],
  },
  {
    label: "Website & App CMS",
    items: [
      {
        label: "Site & Hero",
        href: "/admin/cms",
        icon: "cms",
        permission: "CMS:VIEW",
        superOnly: true,
      },
      {
        label: "Banners & Sections",
        href: "/admin/cms/content",
        icon: "image",
        permission: "CMS:VIEW",
        superOnly: true,
      },
      {
        label: "Blog, News & Resources",
        href: "/admin/cms/editorial",
        icon: "reports",
        permission: "CMS:VIEW",
        superOnly: true,
      },
      {
        label: "Sectors, Certs & FAQs",
        href: "/admin/cms/pages",
        icon: "globe",
        permission: "CMS:VIEW",
        superOnly: true,
      },
      {
        label: "Website Enquiries",
        href: "/admin/cms/enquiries",
        icon: "inbox",
        permission: "CMS:VIEW",
        superOnly: true,
      },
    ],
  },
];

function isItemActive(pathname: string, href: string) {
  return href === "/admin" || href === "/admin/cms"
    ? pathname === href
    : pathname === href || pathname.startsWith(href + "/");
}

function Navigation({ actor, onNavigate }: { actor: AccessDto; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of groups) {
      initial[group.label] = group.items.some((item) => isItemActive(pathname, item.href));
    }
    if (!Object.values(initial).some(Boolean)) {
      initial["Overview"] = true;
    }
    return initial;
  });

  function toggleGroup(label: string) {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  }

  return (
    <nav aria-label="Main navigation">
      {groups.map((group) => {
        const items = group.items.filter(
          (item) =>
            canSeeAdminPage(actor, item.href) &&
            (!item.permission || actor.permissions.includes(item.permission)) &&
            (!item.superOnly || actor.roles.includes("SUPER_ADMIN")),
        );
        if (!items.length) return null;
        const hasActiveChild = items.some((item) => isItemActive(pathname, item.href));
        const isOpen = Boolean(openGroups[group.label]);
        return (
          <div className={`nav-group${isOpen ? " is-open" : ""}`} key={group.label}>
            <button
              type="button"
              className={`nav-group-toggle${hasActiveChild ? " has-active" : ""}`}
              aria-expanded={isOpen}
              onClick={() => toggleGroup(group.label)}
              title={group.label}
            >
              <span className="nav-label">{group.label}</span>
              <span className="nav-group-meta">
                {!isOpen && hasActiveChild && <span className="nav-active-dot" aria-hidden="true" />}
                <Icon
                  name={isOpen ? "down" : "chevron"}
                  className="nav-group-chevron"
                />
              </span>
            </button>
            <div className="nav-group-items" hidden={!isOpen}>
              {items.map((item) => (
                <Link
                  className="nav-link"
                  key={item.href}
                  href={item.href}
                  aria-current={isItemActive(pathname, item.href) ? "page" : undefined}
                  onClick={onNavigate}
                  title={item.label}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children, actor }: { children: ReactNode; actor: AccessDto }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const canSearchBookings = actor.permissions.includes("BOOKING:VIEW");
  const canSearchLab = actor.permissions.includes("LAB_TEST:VIEW");
  const initials = actor.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
  function closeDrawer() {
    drawer.current?.close();
    setDrawerOpen(false);
    trigger.current?.focus();
  }
  return (
    <div className={`shell${collapsed ? " shell-collapsed" : ""}`}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar" id="desktop-navigation">
        <Link href="/admin" className="sidebar-brand" aria-label="Bostaurus Lab dashboard">
          <Brand variant="sidebar" compact={collapsed} />
        </Link>
        <Navigation actor={actor} />
        <p className="sidebar-note">
          <Icon name="leaf" />
          <span>
            Agricultural testing.
            <br />
            Confidence in every sample.
          </span>
        </p>
      </aside>
      <div className="workspace">
        <header className="header">
          <button
            className="menu-button desktop-menu-button icon-button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle navigation"
            aria-expanded={!collapsed}
            aria-controls="desktop-navigation"
          >
            <Icon name="menu" />
          </button>
          <button
            className="menu-button mobile-menu-button icon-button"
            ref={trigger}
            onClick={() => {
              drawer.current?.showModal();
              setDrawerOpen(true);
            }}
            aria-label="Toggle navigation"
            aria-expanded={drawerOpen}
            aria-controls="mobile-navigation"
            aria-haspopup="dialog"
          >
            <Icon name="menu" />
          </button>
          {canSearchBookings || canSearchLab ? (
            <form
              className="global-search"
              action={canSearchBookings ? "/admin/bookings" : "/admin/laboratory"}
              role="search"
            >
              <label className="sr-only" htmlFor="workspace-search">
                {canSearchBookings
                  ? "Search bookings by booking number, customer or phone"
                  : "Search laboratory by accession, booking, test or sample"}
              </label>
              <button type="submit" className="search-submit" aria-label="Search">
                <Icon name="search" />
              </button>
              <input
                id="workspace-search"
                name="search"
                type="search"
                maxLength={100}
                placeholder={
                  canSearchBookings
                    ? "Search bookings by ID, customer name or phone…"
                    : "Search accession, booking, test or sample…"
                }
              />
            </form>
          ) : (
            <span className="header-workspace">Laboratory workspace</span>
          )}
          <details className="staff-menu">
            <summary>
              <span className="avatar">{initials}</span>
              <span className="staff-identity">
                <strong>{actor.name}</strong>
                <small>{actor.roles.map(statusLabel).join(", ")}</small>
              </span>
              <Icon name="down" />
            </summary>
            <div className="staff-popover">
              <strong>{actor.name}</strong>
              {actor.email && <small style={{ display: "block", marginBottom: 4 }}>{actor.email}</small>}
              <p>
                {actor.globalZoneAccess
                  ? "Global access (all zones)"
                  : `${actor.zones.length} assigned active zones`}
              </p>
              <div className="actions" style={{ marginBottom: 8 }}>
                <Link href="/admin/account" className="action-pill">
                  Account &amp; Permissions
                </Link>
              </div>
              <LogoutButton />
            </div>
          </details>
        </header>
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="footer">
          <span>© Bostaurus Lab</span>
          <span>Agricultural Testing &amp; Sample Management</span>
        </footer>
      </div>
      <dialog
        id="mobile-navigation"
        ref={drawer}
        className="mobile-drawer"
        aria-labelledby="navigation-title"
        onClose={() => {
          setDrawerOpen(false);
          trigger.current?.focus();
        }}
        onClick={(event) => {
          if (
            event.target === event.currentTarget &&
            event.clientX > event.currentTarget.getBoundingClientRect().right
          )
            closeDrawer();
        }}
      >
        <div className="drawer-heading">
          <h2 id="navigation-title">Navigation</h2>
          <button className="icon-button" onClick={closeDrawer} aria-label="Close navigation">
            <Icon name="close" />
          </button>
        </div>
        <Brand variant="sidebar" />
        <Navigation actor={actor} onNavigate={closeDrawer} />
      </dialog>
    </div>
  );
}
