"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="state-card">
      <h1>Unable to load this page</h1>
      <p>Please try again.</p>
      <button onClick={retry}>Try again</button>
    </main>
  );
}
