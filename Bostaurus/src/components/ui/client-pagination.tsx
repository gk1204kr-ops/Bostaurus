"use client";

export function ClientPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages);
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>
        Page {safePage} of {pages} · {total} records
      </span>
      <div className="actions">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          disabled={safePage >= pages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}

export function paginateSlice<T>(items: T[], page: number, pageSize = 10) {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.max(1, Math.min(page, pages));
  const start = (safePage - 1) * pageSize;
  return {
    page: safePage,
    pageSize,
    total: items.length,
    rows: items.slice(start, start + pageSize),
  };
}
