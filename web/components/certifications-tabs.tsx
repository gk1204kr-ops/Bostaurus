"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./icon";
import type { CmsCertification } from "@/lib/cms";

const groups = [
  { key: "ALL", label: "All Standards" },
  { key: "PLANS", label: "Plans" },
  { key: "RESOURCES", label: "Resources" },
  { key: "DOWNLOADS", label: "Downloads" },
] as const;

export function CertificationsTabs({ items }: { items: CmsCertification[] }) {
  const [active, setActive] = useState<(typeof groups)[number]["key"]>("ALL");
  const visible = active === "ALL" ? items : items.filter((c) => c.tabGroup === active);

  return (
    <>
      <div className="filter-tabs wide-tabs" role="tablist" aria-label="Certification categories">
        {groups.map((g) => (
          <button
            type="button"
            key={g.key}
            role="tab"
            aria-selected={active === g.key}
            className={active === g.key ? "active" : ""}
            onClick={() => setActive(g.key)}
          >
            {g.label}
          </button>
        ))}
      </div>
      <div className="cert-grid">
        {visible.map((item) => (
          <article key={item.id}>
            <div className="cert-icon">
              <Icon name="shield" size={44} />
            </div>
            {item.badge && <span className="cert-badge">{item.badge}</span>}
            <h2>{item.title}</h2>
            <p>{item.summary}</p>
            {item.details && <small className="cert-details">{item.details}</small>}
            <Link className="primary-button" href={item.documentUrl || "/contact"}>
              Request Details
            </Link>
          </article>
        ))}
      </div>
      {visible.length === 0 && <p>No certifications published in this group yet.</p>}
    </>
  );
}
