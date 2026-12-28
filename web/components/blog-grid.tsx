"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { CmsBlogPost } from "@/lib/cms";

export function BlogGrid({ posts }: { posts: CmsBlogPost[] }) {
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean)))],
    [posts],
  );
  const [tab, setTab] = useState("All");
  const visible = useMemo(
    () => (tab === "All" ? posts : posts.filter((p) => p.category === tab)),
    [posts, tab],
  );

  return (
    <>
      <div className="filter-tabs" role="tablist" aria-label="Blog categories">
        {categories.map((cat) => (
          <button
            type="button"
            key={cat}
            role="tab"
            aria-selected={tab === cat}
            className={tab === cat ? "active" : ""}
            onClick={() => setTab(cat)}
          >
            {cat}
          </button>
        ))}
      </div>
      <div className="blog-grid">
        {visible.map((post) => (
          <article key={post.id}>
            <Link href={`/blog/${post.slug}`} className="blog-card-link">
              <div className="card-image">
                <Image
                  src={post.coverImageUrl || "/images/figma/crop.png"}
                  alt={post.title}
                  fill
                  sizes="(max-width: 760px) 100vw, 45vw"
                />
              </div>
              <div>
                <h2>{post.title}</h2>
                <p>
                  <span>{post.publishedDate}</span>
                  <span>→</span>
                </p>
              </div>
            </Link>
          </article>
        ))}
      </div>
      {visible.length === 0 && <p>No blog articles published in this category yet.</p>}
    </>
  );
}
