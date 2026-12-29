import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogueActionButton } from "@/components/catalogue-action-button";
import { Icon } from "@/components/icon";
import { PageBanner } from "@/components/page-banner";
import { testingServices, type ServiceKey } from "@/components/service-catalogue";
import { ServiceIcon } from "@/components/service-icon";
import { fetchPublicCms, resolveTestVersion, type PublicTestItem } from "@/lib/cms";
import { getSiteOrigin } from "@/lib/seo";
import { toSlug } from "@/lib/slugs";

function mapIcon(text: string): ServiceKey {
  const s = text.toLowerCase();
  if (s.includes("feed")) return "feed";
  if (s.includes("soil")) return "soil";
  if (s.includes("water")) return "water";
  if (s.includes("plant") || s.includes("forage")) return "plant";
  if (s.includes("molasses") || s.includes("sugar")) return "molasses";
  if (s.includes("mycotoxin") || s.includes("toxin")) return "mycotoxin";
  if (s.includes("oil") || s.includes("fat")) return "oil";
  if (s.includes("mineral")) return "mineral";
  if (s.includes("chem")) return "chemical";
  if (s.includes("nutri")) return "nutrition";
  return "other";
}

function findMatchedData(
  cms: Awaited<ReturnType<typeof fetchPublicCms>>,
  slug: string,
) {
  const clean = toSlug(decodeURIComponent(slug));
  const category = cms.catalogue.categories.find(
    (c) =>
      toSlug(c.code) === clean ||
      toSlug(c.name) === clean ||
      c.id.toLowerCase() === clean,
  );
  if (category) {
    const tests = cms.catalogue.tests.filter(
      (t) => t.category.id === category.id || t.category.code === category.code,
    );
    const testIds = new Set(tests.map((t) => t.id));
    const packages = cms.catalogue.packages.filter((p) =>
      p.tests.some((pt) => testIds.has(pt.id)),
    );
    return { mode: "category" as const, category, tests, packages, test: null };
  }

  const test = cms.catalogue.tests.find(
    (t) =>
      toSlug(t.code) === clean ||
      toSlug(t.name) === clean ||
      t.id.toLowerCase() === clean,
  );
  if (test) {
    const packages = cms.catalogue.packages.filter((p) =>
      p.tests.some((pt) => pt.id === test.id),
    );
    const relatedTests = cms.catalogue.tests
      .filter((t) => t.id !== test.id && t.category.id === test.category.id)
      .slice(0, 4);
    return { mode: "test" as const, category: test.category, tests: relatedTests, packages, test };
  }

  const presetEntry = Object.entries(testingServices).find(
    ([key, item]) => toSlug(key) === clean || toSlug(item.title) === clean,
  );
  if (presetEntry) {
    const [presetKey, preset] = presetEntry;
    const tests = cms.catalogue.tests.filter((t) =>
      `${t.category.code} ${t.category.name} ${t.name}`
        .toLowerCase()
        .includes(presetKey),
    );
    const testIds = new Set(tests.map((t) => t.id));
    const packages = cms.catalogue.packages.filter((p) =>
      p.tests.some((pt) => testIds.has(pt.id)),
    );
    return {
      mode: "category" as const,
      category: {
        id: presetKey,
        code: presetKey.toUpperCase(),
        name: preset.title,
        description: preset.description,
      },
      tests,
      packages,
      test: null,
    };
  }

  return null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const [{ slug }, cms] = await Promise.all([params, fetchPublicCms()]);
  const matched = findMatchedData(cms, slug);
  if (!matched) return { title: "Service Not Found" };
  const title = matched.test ? matched.test.name : matched.category.name;
  const ver = matched.test ? resolveTestVersion(matched.test) : null;
  const description =
    ver?.description ||
    matched.category.description ||
    `Explore ${title} analytical laboratory testing at Bostaurus Lab.`;
  const origin = getSiteOrigin();
  return {
    title,
    description,
    alternates: { canonical: `${origin}/services/${encodeURIComponent(slug)}` },
  };
}

function ParameterTable({ test }: { test: PublicTestItem }) {
  const ver = resolveTestVersion(test);
  if (!ver || ver.parameters.length === 0) return null;
  return (
    <div className="param-table-wrap">
      <table className="param-table">
        <thead>
          <tr>
            <th>Parameter Name</th>
            <th>Code</th>
            <th>Unit</th>
            <th>Result Type</th>
          </tr>
        </thead>
        <tbody>
          {ver.parameters.map((param) => (
            <tr key={param.code}>
              <td>
                <strong>{param.name}</strong>
              </td>
              <td>{param.code}</td>
              <td>{param.unit || "—"}</td>
              <td>{param.resultType}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, cms] = await Promise.all([params, fetchPublicCms()]);
  const matched = findMatchedData(cms, slug);
  if (!matched) notFound();

  const { mode, category, tests, packages, test } = matched;
  const version = test ? resolveTestVersion(test) : null;
  const pageTitle = test ? test.name : category.name;
  const pageSubtitle =
    version?.description ||
    category.description ||
    "Accredited-grade agricultural diagnostic workflows backed by digital sample tracking and verified PDF reporting.";
  const otherCategories = cms.catalogue.categories
    .filter((c) => c.id !== category.id && toSlug(c.code) !== toSlug(category.code))
    .slice(0, 4);

  return (
    <main>
      <PageBanner
        title={pageTitle}
        subtitle={pageSubtitle}
        image={test?.imageUrl || cms.settings.servicesBannerImageUrl || "/images/figma/services-hero.png"}
        active={pageTitle}
      />

      <section className="content-section shell">
        <div style={{ marginBottom: 18 }}>
          <Link href="/services" style={{ color: "var(--blue)", fontWeight: 700, fontSize: 14 }}>
            ← All Testing Services
          </Link>
        </div>

        {mode === "test" && test ? (
          <>
            <div className="detail-grid-2">
              <div className="detail-info-card">
                <div className="inline-actions" style={{ justifyContent: "space-between" }}>
                  <div className="inline-actions">
                    <ServiceIcon service={mapIcon(`${test.category.code} ${test.name}`)} />
                    <div>
                      <span className="package-code">
                        {test.category.name} · {test.code}
                      </span>
                      <h2 style={{ margin: "4px 0 0" }}>{test.name}</h2>
                    </div>
                  </div>
                </div>

                <p style={{ margin: 0, lineHeight: 1.7 }}>
                  {version?.description ||
                    test.category.description ||
                    "Configured laboratory testing method managed dynamically in the Bostaurus Lab catalogue."}
                </p>

                <div className="detail-spec-chips">
                  {version?.sampleType?.name && (
                    <span className="detail-spec-chip">Sample Type: {version.sampleType.name}</span>
                  )}
                  {version?.sampleQuantity && (
                    <span className="detail-spec-chip">
                      Required Qty: {version.sampleQuantity}{" "}
                      {version.sampleQuantityUnit || version.sampleType.defaultUnit || ""}
                    </span>
                  )}
                  {version?.turnaroundHours && (
                    <span className="detail-spec-chip">Turnaround: {version.turnaroundHours} hours</span>
                  )}
                  {version?.methodReference && (
                    <span className="detail-spec-chip">Method: {version.methodReference}</span>
                  )}
                </div>

                {version?.customerInstructions && (
                  <div className="modal-note">
                    <strong>Sample Collection &amp; Packaging Guidance:</strong>{" "}
                    {version.customerInstructions}
                  </div>
                )}

                {version && version.parameters.length > 0 && (
                  <div>
                    <h3 style={{ marginBottom: 10 }}>Included Analytical Parameters ({version.parameters.length})</h3>
                    <ParameterTable test={test} />
                  </div>
                )}
              </div>

              <aside className="detail-info-card">
                <span className="portal-eyebrow">PRICING &amp; BOOKING</span>
                <h3 style={{ margin: 0 }}>
                  {test.currentPrice
                    ? `${test.currentPrice.currency} ${test.currentPrice.amount}`
                    : "Contact for Pricing"}
                </h3>
                <p style={{ margin: 0, fontSize: 14, color: "var(--body)" }}>
                  Add this test to your basket to schedule doorstep sample pickup or customer-arranged
                  courier submission and receive a verified PDF certificate.
                </p>
                <div className="inline-actions">
                  <CatalogueActionButton
                    bookRedirect
                    entry={{
                      kind: "test",
                      id: test.id,
                      code: test.code,
                      name: test.name,
                      categoryOrSummary: version?.sampleType?.name
                        ? `${test.category.name} · ${version.sampleType.name}`
                        : test.category.name,
                      amount: test.currentPrice?.amount ?? null,
                      currency: test.currentPrice?.currency ?? "INR",
                    }}
                  />
                  <CatalogueActionButton
                    entry={{
                      kind: "test",
                      id: test.id,
                      code: test.code,
                      name: test.name,
                      categoryOrSummary: version?.sampleType?.name
                        ? `${test.category.name} · ${version.sampleType.name}`
                        : test.category.name,
                      amount: test.currentPrice?.amount ?? null,
                      currency: test.currentPrice?.currency ?? "INR",
                    }}
                  />
                </div>
                <Link className="outline-button" href="/serviceability">
                  Check Pickup Serviceability
                </Link>
              </aside>
            </div>

            {tests.length > 0 && (
              <div style={{ marginTop: 40 }}>
                <h2>Related Tests in {category.name}</h2>
                <div className="test-list">
                  {tests.map((rel) => {
                    const ver = resolveTestVersion(rel);
                    return (
                      <article key={rel.id}>
                        <span className="round-icon">
                          <Icon name="beaker" size={20} />
                        </span>
                        <span>
                          <strong>{rel.name}</strong>
                          <small>
                            {rel.code}
                            {ver?.turnaroundHours ? ` · ${ver.turnaroundHours}h TAT` : ""}
                            {rel.currentPrice
                              ? ` · ${rel.currentPrice.currency} ${rel.currentPrice.amount}`
                              : ""}
                          </small>
                        </span>
                        <Link
                          className="view-detail-btn"
                          href={`/services/${encodeURIComponent(toSlug(rel.code))}`}
                        >
                          View Service <Icon name="arrow" size={16} />
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="detail-grid-2">
              <div className="detail-info-card">
                <div className="inline-actions">
                  <ServiceIcon service={mapIcon(`${category.code} ${category.name}`)} />
                  <div>
                    <span className="package-code">SERVICE CATEGORY · {category.code}</span>
                    <h2 style={{ margin: "4px 0 0" }}>{category.name} Overview</h2>
                  </div>
                </div>
                <p style={{ margin: 0, lineHeight: 1.7 }}>{pageSubtitle}</p>
                <div className="detail-spec-chips">
                  <span className="detail-spec-chip">{tests.length} Available Tests</span>
                  <span className="detail-spec-chip">{packages.length} Bundled Packages</span>
                </div>
                <div className="inline-actions">
                  <Link
                    className="primary-button"
                    href={`/services?category=${encodeURIComponent(category.code)}#catalogue-browser`}
                  >
                    Filter in Full Catalogue
                  </Link>
                  <Link className="outline-button" href="/contact">
                    Request Custom Assay
                  </Link>
                </div>
              </div>

              <div className="detail-info-card">
                {cms.settings.servicesBannerImageUrl && (
                  <div style={{ position: "relative", width: "100%", height: 210, borderRadius: 12, overflow: "hidden" }}>
                    <Image
                      src={cms.settings.servicesBannerImageUrl}
                      alt={category.name}
                      fill
                      sizes="(max-width: 760px) 100vw, 40vw"
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                )}
                <p style={{ margin: 0, fontSize: 13.5, color: "var(--body)" }}>
                  All test definitions, turnaround expectations, sample collection guidelines, and
                  pricing below are synced directly from the live Bostaurus Lab database.
                </p>
              </div>
            </div>

            <div style={{ marginTop: 36 }}>
              <h2>Available {category.name} ({tests.length})</h2>
              {tests.length === 0 ? (
                <div className="portal-empty" style={{ marginTop: 14 }}>
                  <p>
                    No individual tests are currently published under {category.name}. Contact our
                    team for custom laboratory testing requests.
                  </p>
                  <Link className="primary-button" href="/contact">
                    Contact Lab Team
                  </Link>
                </div>
              ) : (
                <div className="test-list" style={{ marginTop: 14 }}>
                  {tests.map((t) => {
                    const ver = resolveTestVersion(t);
                    return (
                      <article key={t.id}>
                        <span className="round-icon">
                          <Icon name="beaker" size={20} />
                        </span>
                        <span>
                          <strong>{t.name}</strong>
                          <small>
                            {t.code}
                            {ver?.sampleType?.name ? ` · ${ver.sampleType.name}` : ""}
                            {ver?.turnaroundHours ? ` · ${ver.turnaroundHours}h TAT` : ""}
                            {ver?.parameters?.length ? ` · ${ver.parameters.length} parameters` : ""}
                            {t.currentPrice
                              ? ` · ${t.currentPrice.currency} ${t.currentPrice.amount}`
                              : " · Price on enquiry"}
                          </small>
                        </span>
                        <div className="inline-actions">
                          <CatalogueActionButton
                            entry={{
                              kind: "test",
                              id: t.id,
                              code: t.code,
                              name: t.name,
                              categoryOrSummary: ver?.sampleType?.name
                                ? `${t.category.name} · ${ver.sampleType.name}`
                                : t.category.name,
                              amount: t.currentPrice?.amount ?? null,
                              currency: t.currentPrice?.currency ?? "INR",
                            }}
                          />
                          <Link
                            className="view-detail-btn"
                            href={`/services/${encodeURIComponent(toSlug(t.code))}`}
                          >
                            Full Details <Icon name="arrow" size={16} />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {packages.length > 0 && (
          <div className="catalogue-packages">
            <h2>Packages Including {pageTitle} ({packages.length})</h2>
            <div className="package-card-grid">
              {packages.map((pkg) => (
                <article key={pkg.id} className="package-card">
                  <span className="package-code">{pkg.code}</span>
                  <strong>{pkg.name}</strong>
                  {pkg.description && <p>{pkg.description}</p>}
                  <small>{pkg.tests.map((pt) => pt.name).join(" · ")}</small>
                  <div className="package-card-foot">
                    <strong>
                      {pkg.currentPrice
                        ? `${pkg.currentPrice.currency} ${pkg.currentPrice.amount}`
                        : "Contact for pricing"}
                    </strong>
                    <CatalogueActionButton
                      entry={{
                        kind: "package",
                        id: pkg.id,
                        code: pkg.code,
                        name: pkg.name,
                        categoryOrSummary: `${pkg.tests.length} included test(s)`,
                        amount: pkg.currentPrice?.amount ?? null,
                        currency: pkg.currentPrice?.currency ?? "INR",
                      }}
                    />
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {otherCategories.length > 0 && (
          <div style={{ marginTop: 42 }}>
            <h2>Explore Other Testing Services</h2>
            <div className="service-category-grid" style={{ marginTop: 14 }}>
              {otherCategories.map((cat) => (
                <Link
                  className="service-card"
                  href={`/services/${encodeURIComponent(toSlug(cat.code || cat.name))}`}
                  key={cat.id}
                >
                  <ServiceIcon service={mapIcon(`${cat.code} ${cat.name}`)} />
                  <span className="service-card-copy">
                    <strong>{cat.name}</strong>
                    <small>{cat.description || "Laboratory analytical testing"}</small>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
