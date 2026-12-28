import Link from "next/link";

export function PaginationNav({
  pathname,
  page,
  pageSize,
  total,
  params = {},
}: {
  pathname: string;
  page: number;
  pageSize: number;
  total: number;
  params?: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  function href(nextPage: number) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    query.set("page", String(nextPage));
    query.set("pageSize", String(pageSize));
    return `${pathname}?${query.toString()}`;
  }
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>
        Page {Math.min(page, pages)} of {pages} · {total} records
      </span>
      <div className="actions">
        {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
        {page < pages && <Link href={href(page + 1)}>Next</Link>}
      </div>
    </nav>
  );
}
