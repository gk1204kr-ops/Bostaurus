"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "./icon";
import type { CmsNewsArticle, CmsResource } from "@/lib/cms";

const tabs = ["News", "Resources", "Downloads"] as const;

export function ResourceTabs({
  news,
  resources,
  defaultTab = "News",
}: {
  news: CmsNewsArticle[];
  resources: CmsResource[];
  defaultTab?: (typeof tabs)[number];
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>(defaultTab);
  const filteredResources =
    tab === "Downloads"
      ? resources.filter((r) => r.category.toLowerCase() === "downloads" || r.downloadUrl)
      : resources;

  return (
    <>
      <div className="filter-tabs wide-tabs" role="tablist" aria-label="News and resources">
        {tabs.map((name) => (
          <button
            type="button"
            key={name}
            role="tab"
            aria-selected={tab === name}
            className={tab === name ? "active" : ""}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === "News" ? (
        <div className="news-grid">
          {news.map((item) => (
            <article key={item.id}>
              <div className="card-image">
                <Image
                  src={item.coverImageUrl || "/images/figma/cows.png"}
                  alt={item.title}
                  fill
                  sizes="(max-width: 760px) 100vw, 30vw"
                />
              </div>
              <div>
                <h2>{item.title}</h2>
                <p>
                  {item.publishedDate} &nbsp;|&nbsp; {item.readTime}
                </p>
                <Link href={`/news/${item.slug}`}>
                  Read More <Icon name="arrow" size={16} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="featured-resources">
          <h2>{tab === "Downloads" ? "Available Downloads" : "Featured Resources"}</h2>
          {filteredResources.map((item) => (
            <article key={item.id}>
              <span className="round-icon">
                <Icon name="document" />
              </span>
              <span>
                <strong>{item.title}</strong>
                <small>
                  {item.fileType} | {item.fileSize} — {item.description}
                </small>
              </span>
              {item.downloadUrl && item.downloadUrl.startsWith("http") ? (
                <a href={item.downloadUrl} target="_blank" rel="noreferrer">
                  Download ↓
                </a>
              ) : (
                <Link href={item.downloadUrl || "/contact"}>Request copy ↓</Link>
              )}
            </article>
          ))}
          {filteredResources.length === 0 && <p>No resources published in this section yet.</p>}
        </section>
      )}
    </>
  );
}
