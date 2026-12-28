import Image from "next/image";
import Link from "next/link";

export function PageBanner({ title, subtitle, image, active }: { title: string; subtitle: string; image: string; active?: string }) {
  return (
    <>
      <section className="page-banner shell">
        <Image src={image} alt="" fill priority sizes="(max-width: 900px) 100vw, 1180px" />
        <div className="page-banner-shade" />
        <div className="page-banner-copy"><h1>{title}</h1><p>{subtitle}</p></div>
      </section>
      <nav className="breadcrumbs shell" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><strong>{active || title}</strong></nav>
    </>
  );
}
