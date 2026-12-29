"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "./icon";
import {
  resolveTestVersion,
  type PublicPackageItem,
  type PublicTestItem,
} from "@/lib/cms";
import { toSlug } from "@/lib/slugs";
import {
  readBasket,
  subscribeBasket,
  toggleBasketItem,
  type BasketEntry,
} from "@/lib/portal";

export function Catalogue({
  categories,
  tests,
  packages,
  initialCategory = "all",
  initialView = "tests",
}: {
  categories: Array<{ id: string; code: string; name: string; description: string | null }>;
  tests: PublicTestItem[];
  packages: PublicPackageItem[];
  platformUrl?: string;
  initialCategory?: string;
  initialView?: "tests" | "packages";
}) {
  const [view, setView] = useState<"tests" | "packages">(initialView);
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("az");
  const [selectedTest, setSelectedTest] = useState<PublicTestItem | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PublicPackageItem | null>(null);
  const [basket, setBasket] = useState<BasketEntry[]>([]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  useEffect(() => {
    setBasket(readBasket());
    return subscribeBasket(setBasket);
  }, []);

  useEffect(() => {
    if (!selectedTest && !selectedPackage) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedTest(null);
        setSelectedPackage(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTest, selectedPackage]);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleTests = useMemo(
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

  const visiblePackages = useMemo(
    () =>
      packages
        .filter(
          (pkg) =>
            !normalizedQuery ||
            `${pkg.name} ${pkg.code} ${pkg.tests.map((t) => t.name).join(" ")}`
              .toLowerCase()
              .includes(normalizedQuery),
        )
        .sort((a, b) =>
          sort === "az" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
        ),
    [normalizedQuery, packages, sort],
  );

  function inBasket(kind: "test" | "package", id: string) {
    return basket.some((item) => item.kind === kind && item.id === id);
  }

  function handleToggleTest(test: PublicTestItem) {
    const version = resolveTestVersion(test);
    const { items } = toggleBasketItem({
      kind: "test",
      id: test.id,
      code: test.code,
      name: test.name,
      categoryOrSummary: version?.sampleType?.name
        ? `${test.category.name} · ${version.sampleType.name}`
        : test.category.name,
      amount: test.currentPrice?.amount ?? null,
      currency: test.currentPrice?.currency ?? "INR",
    });
    setBasket(items);
  }

  function handleTogglePackage(pkg: PublicPackageItem) {
    const { items } = toggleBasketItem({
      kind: "package",
      id: pkg.id,
      code: pkg.code,
      name: pkg.name,
      categoryOrSummary: `${pkg.tests.length} included test(s)`,
      amount: pkg.currentPrice?.amount ?? null,
      currency: pkg.currentPrice?.currency ?? "INR",
    });
    setBasket(items);
  }

  const selectedVersion = selectedTest ? resolveTestVersion(selectedTest) : null;

  return (
    <section className="catalogue-panel">
      <div className="section-title catalogue-header-row">
        <div>
          <h2>Sample Test Catalogue</h2>
          <p>
            Browse live tests and bundled packages managed directly from the Bostaurus laboratory
            catalogue.
          </p>
        </div>
        <div className="catalogue-view-tabs" role="tablist" aria-label="Catalogue view">
          <button
            type="button"
            role="tab"
            aria-selected={view === "tests"}
            className={view === "tests" ? "active" : ""}
            onClick={() => setView("tests")}
          >
            Individual Tests ({tests.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "packages"}
            className={view === "packages" ? "active" : ""}
            onClick={() => setView("packages")}
          >
            Packages ({packages.length})
          </button>
          <Link className="basket-cta-pill" href="/basket">
            View Basket ({basket.length})
          </Link>
        </div>
      </div>

      <div className="catalogue-toolbar">
        <label>
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Search tests and packages"
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              view === "packages"
                ? "Search package name, code, or test..."
                : "Search test name or code..."
            }
          />
        </label>
        {view === "tests" ? (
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
        ) : (
          <button type="button" className="outline-button" onClick={() => setView("tests")}>
            Switch to Tests
          </button>
        )}
        <select aria-label="Sort results" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="az">Sort by: A-Z</option>
          <option value="za">Sort by: Z-A</option>
        </select>
      </div>

      {view === "tests" ? (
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
            {visibleTests.map((test) => {
              const ver = resolveTestVersion(test);
              const added = inBasket("test", test.id);
              return (
                <article key={test.id}>
                  <span className="round-icon">
                    {test.imageUrl ? (
                      <Image
                        src={test.imageUrl}
                        alt=""
                        width={42}
                        height={42}
                        style={{ borderRadius: "999px", objectFit: "cover" }}
                      />
                    ) : (
                      <Icon name="beaker" size={20} />
                    )}
                  </span>
                  <span>
                    <strong>{test.name}</strong>
                    <small>
                      {test.category.name}
                      {ver?.sampleType?.name ? ` · ${ver.sampleType.name}` : ""}
                      {ver?.turnaroundHours ? ` · ${ver.turnaroundHours}h TAT` : ""}
                      {test.currentPrice
                        ? ` · ${test.currentPrice.currency} ${test.currentPrice.amount}`
                        : " · Price on enquiry"}
                    </small>
                  </span>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className={added ? "basket-added-btn" : "add-basket-btn"}
                      onClick={() => handleToggleTest(test)}
                    >
                      {added ? "In Basket ✓" : "+ Add"}
                    </button>
                    <Link
                      className="view-detail-btn"
                      href={`/services/${encodeURIComponent(toSlug(test.code))}`}
                    >
                      Details <Icon name="arrow" size={16} />
                    </Link>
                  </div>
                </article>
              );
            })}
            {visibleTests.length === 0 && (
              <p className="catalogue-empty">
                No tests match your search. Try another name or category.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="catalogue-packages" style={{ marginTop: 12 }}>
          <div className="package-card-grid">
            {visiblePackages.map((pkg) => {
              const added = inBasket("package", pkg.id);
              return (
                <article key={pkg.id} className="package-card">
                  <span className="package-code">{pkg.code}</span>
                  <strong>{pkg.name}</strong>
                  {pkg.description && <p>{pkg.description}</p>}
                  <small>
                    {pkg.tests.length
                      ? pkg.tests.map((t) => t.name).join(" · ")
                      : "Included tests configured in laboratory"}
                  </small>
                  <div className="package-card-foot">
                    <strong>
                      {pkg.currentPrice
                        ? `${pkg.currentPrice.currency} ${pkg.currentPrice.amount}`
                        : "Contact for pricing"}
                    </strong>
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="view-detail-btn"
                        onClick={() => setSelectedPackage(pkg)}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => handleTogglePackage(pkg)}
                      >
                        {added ? "In Basket ✓" : "Add to Basket"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {visiblePackages.length === 0 && (
              <p className="catalogue-empty">No packages match your search.</p>
            )}
          </div>
        </div>
      )}

      {view === "tests" && packages.length > 0 && (
        <div className="catalogue-packages">
          <div className="section-heading-line" style={{ marginBottom: 14 }}>
            <h3>Bundled Testing Packages</h3>
            <button type="button" className="view-detail-btn" onClick={() => setView("packages")}>
              View All Packages ({packages.length})
            </button>
          </div>
          <div className="package-card-grid">
            {packages.slice(0, 4).map((pkg) => {
              const added = inBasket("package", pkg.id);
              return (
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
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="view-detail-btn"
                        onClick={() => setSelectedPackage(pkg)}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => handleTogglePackage(pkg)}
                      >
                        {added ? "In Basket ✓" : "Add to Basket"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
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
                <span>
                  {selectedTest.category.name} · {selectedTest.code}
                </span>
                <h3>{selectedTest.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedTest(null)} aria-label="Close">
                ✕
              </button>
            </div>
            {selectedVersion?.description && <p>{selectedVersion.description}</p>}
            <div className="modal-specs">
              <div>
                <small>Sample Type</small>
                <strong>
                  {selectedVersion?.sampleType?.name ?? "Standard"}
                  {selectedVersion?.sampleQuantity
                    ? ` (${selectedVersion.sampleQuantity} ${selectedVersion.sampleQuantityUnit ?? ""})`
                    : ""}
                </strong>
              </div>
              <div>
                <small>Turnaround</small>
                <strong>
                  {selectedVersion?.turnaroundHours
                    ? `${selectedVersion.turnaroundHours} hours`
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
            {selectedVersion?.customerInstructions && (
              <p className="modal-note">
                <strong>Preparation instructions:</strong> {selectedVersion.customerInstructions}
              </p>
            )}
            {selectedVersion?.parameters?.length ? (
              <div className="modal-params">
                <strong>Parameters Included ({selectedVersion.parameters.length})</strong>
                <ul>
                  {selectedVersion.parameters.map((p) => (
                    <li key={p.code}>
                      <span>{p.name}</span>
                      <small>{p.unit ?? p.resultType}</small>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => handleToggleTest(selectedTest)}
              >
                {inBasket("test", selectedTest.id) ? "Remove from Basket" : "Add to Basket"}
              </button>
              <Link className="outline-button" href="/basket">
                Go to Basket ({basket.length})
              </Link>
              <Link
                className="outline-button"
                href={`/contact?subject=${encodeURIComponent(`Enquiry: ${selectedTest.name}`)}`}
              >
                Ask a Question
              </Link>
            </div>
          </div>
        </div>
      )}

      {selectedPackage && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selectedPackage.name}
          onClick={() => setSelectedPackage(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span>BUNDLE PACKAGE · {selectedPackage.code}</span>
                <h3>{selectedPackage.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedPackage(null)} aria-label="Close">
                ✕
              </button>
            </div>
            {selectedPackage.description && <p>{selectedPackage.description}</p>}
            <div className="modal-specs">
              <div>
                <small>Included Tests</small>
                <strong>{selectedPackage.tests.length} Tests</strong>
              </div>
              <div>
                <small>Package Code</small>
                <strong>{selectedPackage.code}</strong>
              </div>
              <div>
                <small>Package Price</small>
                <strong>
                  {selectedPackage.currentPrice
                    ? `${selectedPackage.currentPrice.currency} ${selectedPackage.currentPrice.amount}`
                    : "On enquiry"}
                </strong>
              </div>
            </div>
            <div className="modal-params">
              <strong>Tests Covered ({selectedPackage.tests.length})</strong>
              <ul>
                {selectedPackage.tests.map((t) => (
                  <li key={t.id}>
                    <span>{t.name}</span>
                    <small>{t.code}</small>
                  </li>
                ))}
              </ul>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => handleTogglePackage(selectedPackage)}
              >
                {inBasket("package", selectedPackage.id) ? "Remove from Basket" : "Add to Basket"}
              </button>
              <Link className="outline-button" href="/basket">
                Go to Basket ({basket.length})
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
