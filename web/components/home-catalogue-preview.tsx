"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "./icon";
import {
  resolveTestVersion,
  type PublicPackageItem,
  type PublicTestItem,
} from "@/lib/cms";
import {
  readBasket,
  subscribeBasket,
  toggleBasketItem,
  type BasketEntry,
} from "@/lib/portal";

export function HomeCataloguePreview({
  tests,
  packages,
}: {
  tests: PublicTestItem[];
  packages: PublicPackageItem[];
}) {
  const [basket, setBasket] = useState<BasketEntry[]>([]);

  useEffect(() => {
    setBasket(readBasket());
    return subscribeBasket(setBasket);
  }, []);

  function inBasket(kind: "test" | "package", id: string) {
    return basket.some((item) => item.kind === kind && item.id === id);
  }

  return (
    <>
      <section className="home-section shell" aria-label="Quick customer actions">
        <div className="quick-action-strip">
          <Link href="/services" className="quick-action-tile">
            <span className="round-icon">
              <Icon name="beaker" />
            </span>
            <span>
              <strong>Book a Test</strong>
              <small>Browse full test catalogue</small>
            </span>
          </Link>
          <Link href="/packages" className="quick-action-tile">
            <span className="round-icon">
              <Icon name="package" />
            </span>
            <span>
              <strong>Our Packages</strong>
              <small>Value diagnostic bundles</small>
            </span>
          </Link>
          <Link href="/portal/bookings" className="quick-action-tile">
            <span className="round-icon">
              <Icon name="truck" />
            </span>
            <span>
              <strong>Request Sample Pickup</strong>
              <small>Doorstep pickup &amp; tracking</small>
            </span>
          </Link>
          <Link href="/portal/reports" className="quick-action-tile">
            <span className="round-icon">
              <Icon name="document" />
            </span>
            <span>
              <strong>View Reports</strong>
              <small>Open &amp; download verified PDF</small>
            </span>
          </Link>
          <Link href="/serviceability" className="quick-action-tile">
            <span className="round-icon">
              <Icon name="location" />
            </span>
            <span>
              <strong>Check Serviceability</strong>
              <small>Verify 6-digit PIN coverage</small>
            </span>
          </Link>
          <Link href="/basket" className="quick-action-tile">
            <span className="round-icon">
              <Icon name="check" />
            </span>
            <span>
              <strong>View Basket ({basket.length})</strong>
              <small>Review &amp; complete booking</small>
            </span>
          </Link>
        </div>
      </section>

      {tests.length > 0 && (
        <section className="home-section shell" aria-labelledby="featured-tests-heading">
          <div className="section-heading-line">
            <div>
              <h2 id="featured-tests-heading">Featured Laboratory Tests</h2>
              <p>Popular individual tests with transparent turnaround times and pricing.</p>
            </div>
            <Link href="/services#catalogue-browser">View All Featured Tests</Link>
          </div>
          <div className="package-card-grid">
            {tests.slice(0, 4).map((test) => {
              const ver = resolveTestVersion(test);
              const added = inBasket("test", test.id);
              return (
                <article key={test.id} className="package-card">
                  <span className="package-code">{test.category.name}</span>
                  <strong>{test.name}</strong>
                  <small>
                    {ver?.sampleType?.name ?? "Standard sample"}
                    {ver?.turnaroundHours ? ` · ${ver.turnaroundHours}h TAT` : ""}
                  </small>
                  <div className="package-card-foot">
                    <strong>
                      {test.currentPrice
                        ? `${test.currentPrice.currency} ${test.currentPrice.amount}`
                        : "On enquiry"}
                    </strong>
                    <div className="inline-actions">
                      <Link
                        className="view-detail-btn"
                        href={`/services?category=${encodeURIComponent(test.category.code)}#catalogue-browser`}
                      >
                        Details
                      </Link>
                      <button
                        type="button"
                        className={added ? "basket-added-btn" : "primary-button"}
                        onClick={() =>
                          setBasket(
                            toggleBasketItem({
                              kind: "test",
                              id: test.id,
                              code: test.code,
                              name: test.name,
                              categoryOrSummary: test.category.name,
                              amount: test.currentPrice?.amount ?? null,
                              currency: test.currentPrice?.currency ?? "INR",
                            }).items,
                          )
                        }
                      >
                        {added ? "In Basket ✓" : "Add to Basket"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {packages.length > 0 && (
        <section className="home-section shell" aria-labelledby="home-packages-heading">
          <div className="section-heading-line">
            <div>
              <h2 id="home-packages-heading">Our Testing Packages</h2>
              <p>Multi-parameter testing bundles tailored for farms, dairy, and feed plants.</p>
            </div>
            <Link href="/packages">View All Packages</Link>
          </div>
          <div className="package-card-grid">
            {packages.slice(0, 3).map((pkg) => {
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
                      <Link className="view-detail-btn" href="/packages">
                        Details
                      </Link>
                      <button
                        type="button"
                        className={added ? "basket-added-btn" : "primary-button"}
                        onClick={() =>
                          setBasket(
                            toggleBasketItem({
                              kind: "package",
                              id: pkg.id,
                              code: pkg.code,
                              name: pkg.name,
                              categoryOrSummary: `${pkg.tests.length} test(s)`,
                              amount: pkg.currentPrice?.amount ?? null,
                              currency: pkg.currentPrice?.currency ?? "INR",
                            }).items,
                          )
                        }
                      >
                        {added ? "In Basket ✓" : "Add to Basket"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
