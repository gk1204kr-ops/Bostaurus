"use client";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="state-card">
      <h1>Unable to load this page</h1>
      <p>Please try again.</p>
      <button onClick={() => reset()}>Try again</button>
    </main>
  );
}
