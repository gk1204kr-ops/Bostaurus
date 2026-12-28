"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "./icon";
import type { PublicPackageItem, PublicTestItem } from "@/lib/cms";

export function Catalogue({
  categories,
  tests,
  packages,
  platformUrl,
  initialCategory = "all",
}: {
  categories: Array<{ id: string; code: string; name: string; description: string | null }>;
  tests: PublicTestItem[];
  packages: PublicPackageItem[];
  platformUrl: string;
  initialCategory?: string;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("az");
  const [selectedTest, setSelectedTest] = useState<PublicTestItem | null>(null);

  useEffect(() => {
    if (!selectedTest) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedTest(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTest]);

  const normalizedQuery = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      tests
        .filter(
          (t) =>
            (category === "all" || t.category.code === category || t.category.id === category) &&
            (!normalizedQuery ||
              `${t.name} ${t.code} ${t.category.name}`.toLowerCase().includes(normalizedQuery)),
        )
        .sort((a, b) =>
          sort === "az" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
        ),
    [category, normalizedQuery, sort, tests],
  );

  return (
    <section className="catalogue-panel">
      <div className="section-title">
        <h2>Sample Test Catalogue</h2>
        <p>Browse live tests and packages managed directly from the Bostaurus laboratory catalogue.</p>
      </div>
      <div className="catalogue-toolbar">
        <label>
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Search tests"
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search test name or code..."
          />
        </label>
        <select
          aria-label="Test category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.code}>
              {cat.name}
            </option>
          ))}
        </select>
        <select aria-label="Sort tests" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="az">Sort by: A-Z</option>
          <option value="za">Sort by: Z-A</option>
        </select>
      </div>

      <div className="catalogue-layout">
        <aside>
          <h3>Filter by Category</h3>
          <button
            type="button"
            className={category === "all" ? "active" : ""}
            aria-pressed={category === "all"}
            onClick={() => setCategory("all")}
          >
            <Icon name="package" size={18} />
            All Tests ({tests.length})
          </button>
          {categories.map((cat) => (
            <button
              type="button"
              key={cat.id}
              className={category === cat.code ? "active" : ""}
              aria-pressed={category === cat.code}
              onClick={() => setCategory(cat.code)}
            >
              <Icon name="beaker" size={18} />
              {cat.name}
            </button>
          ))}
        </aside>

        <div className="test-list" aria-live="polite">
          {visible.map((test) => (
            <article key={test.id}>
              <span className="round-icon">
                <Icon name="beaker" size={20} />
              </span>
              <span>
                <strong>{test.name}</strong>
                <small>
                  {test.category.name}
                  {test.currentVersion?.turnaroundHours
                    ? ` · ${test.currentVersion.turnaroundHours}h TAT`
                    : ""}
                  {test.currentPrice
                    ? ` · ${test.currentPrice.currency} ${test.currentPrice.amount}`
                    : ""}
                </small>
              </span>
              <button
                type="button"
                className="view-detail-btn"
                onClick={() => setSelectedTest(test)}
              >
                View Details <Icon name="arrow" size={16} />
              </button>
            </article>
          ))}
          {visible.length === 0 && (
            <p className="catalogue-empty">
              No tests match your search. Try another name or category.
            </p>
          )}
        </div>
      </div>

      {packages.length > 0 && (
        <div className="catalogue-packages">
          <h3>Bundled Testing Packages</h3>
          <div className="package-card-grid">
            {packages.map((pkg) => (
              <article key={pkg.id} className="package-card">
                <span className="package-code">{pkg.code}</span>
                <strong>{pkg.name}</strong>
                {pkg.description && <p>{pkg.description}</p>}
                <small>{pkg.tests.map((t) => t.name).join(" · ")}</small>
                <div className="package-card-foot">
                  <strong>
                    {pkg.currentPrice
                      ? `${pkg.currentPrice.currency} ${pkg.currentPrice.amount}`
                      : "Contact for pricing"}
                  </strong>
                  <a
                    className="primary-button"
                    href={`${platformUrl}/login`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Book Package
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {selectedTest && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selectedTest.name}
          onClick={() => setSelectedTest(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span>{selectedTest.category.name}</span>
                <h3>{selectedTest.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedTest(null)} aria-label="Close">
                ✕
              </button>
            </div>
            {selectedTest.currentVersion?.description && (
              <p>{selectedTest.currentVersion.description}</p>
            )}
            <div className="modal-specs">
              <div>
                <small>Sample Type</small>
                <strong>{selectedTest.currentVersion?.sampleType.name ?? "Standard"}</strong>
              </div>
              <div>
                <small>Turnaround</small>
                <strong>
                  {selectedTest.currentVersion?.turnaroundHours
                    ? `${selectedTest.currentVersion.turnaroundHours} hours`
                    : "Standard SLA"}
                </strong>
              </div>
              <div>
                <small>Price</small>
                <strong>
                  {selectedTest.currentPrice
                    ? `${selectedTest.currentPrice.currency} ${selectedTest.currentPrice.amount}`
                    : "On enquiry"}
                </strong>
              </div>
            </div>
            {selectedTest.currentVersion?.parameters?.length ? (
              <div className="modal-params">
                <strong>Parameters Included ({selectedTest.currentVersion.parameters.length})</strong>
                <ul>
                  {selectedTest.currentVersion.parameters.map((p) => (
                    <li key={p.code}>
                      <span>{p.name}</span>
                      <small>{p.unit ?? p.resultType}</small>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="modal-actions">
              <a
                className="primary-button"
                href={`${platformUrl}/login`}
                target="_blank"
                rel="noreferrer"
              >
                Book in Portal
              </a>
              <a className="outline-button" href="/contact">
                Ask Our Lab Team
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
