import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBanner } from "@/components/page-banner";
import { fetchPublicNews } from "@/lib/cms";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await fetchPublicNews(slug);
  return { title: article ? article.title : "News" };
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await fetchPublicNews(slug);
  if (!article) notFound();

  return (
    <main>
      <PageBanner
        title={article.title}
        subtitle={`${article.publishedDate} · ${article.readTime}`}
        image={article.coverImageUrl || "/images/figma/news-hero.png"}
        active="News"
      />
      <section className="content-section shell article-detail">
        {article.coverImageUrl && (
          <div className="article-cover">
            <Image src={article.coverImageUrl} alt={article.title} fill sizes="(max-width: 900px) 100vw, 860px" />
          </div>
        )}
        <p className="article-lead">{article.summary}</p>
        <div className="article-body">
          {article.content.split(/\n+/).map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
        <div className="article-footer-nav">
          <Link className="outline-button" href="/news">
            ← Back to News
          </Link>
          <Link className="primary-button" href="/contact">
            Contact Lab Team
          </Link>
        </div>
      </section>
    </main>
  );
}
