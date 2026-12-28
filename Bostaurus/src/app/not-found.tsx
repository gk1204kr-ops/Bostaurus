import Link from "next/link";
export default function NotFound() {
  return (
    <main className="state-card">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>This page is unavailable.</p>
      <Link href="/admin">Return to dashboard</Link>
    </main>
  );
}
