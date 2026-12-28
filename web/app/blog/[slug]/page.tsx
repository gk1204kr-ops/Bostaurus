import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicBlog } from "@/lib/cms";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPublicBlog(slug);
  return { title: post ? post.title : "Article" };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await fetchPublicBlog(slug);
  if (!post) notFound();

  return (
    <main>
      <PageBanner
        title={post.title}
        subtitle={`${post.category} · ${post.publishedDate} · ${post.readTime}`}
        image={post.coverImageUrl || "/images/figma/blog-hero.png"}
        active="Blog"
      />
      <section className="content-section shell article-detail">
        <div className="article-meta">
          <span>By {post.authorName}</span>
          <span>{post.publishedDate}</span>
          <span>{post.readTime}</span>
        </div>
        {post.coverImageUrl && (
          <div className="article-cover">
            <Image src={post.coverImageUrl} alt={post.title} fill sizes="(max-width: 900px) 100vw, 860px" />
          </div>
        )}
        <p className="article-lead">{post.summary}</p>
        <div className="article-body">
          {post.content.split(/\n+/).map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
        <div className="article-footer-nav">
          <Link className="outline-button" href="/blog">
            ← Back to Blog
          </Link>
          <Link className="primary-button" href="/services">
            Explore Related Tests
          </Link>
        </div>
      </section>
    </main>
  );
}
