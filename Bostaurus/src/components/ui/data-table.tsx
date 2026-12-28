"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { PaginationNav } from "@/components/operations/pagination-nav";
import { Icon } from "@/components/ui/icon";

export type DataTableColumn = {
  key: string;
  label: string;
  filter?: "text" | "select" | "none";
  filterOptions?: string[];
  filterPlaceholder?: string;
  sortable?: boolean;
};

export type DataTableRow = {
  id: string;
  cells: ReactNode[];
  filterValues: string[];
  sortValues?: (string | number)[];
};

type ServerPaginationProps = {
  pathname: string;
  page: number;
  pageSize: number;
  total: number;
  params?: Record<string, string | undefined>;
};

export function DataTable({
  columns,
  rows,
  title,
  subtitle,
  searchPlaceholder = "Quick search across all columns…",
  emptyMessage = "No matching records found.",
  initialPageSize = 10,
  pageSizeOptions = [10, 20, 50],
  toolbarExtra,
  serverPagination,
}: {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  title?: string;
  subtitle?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  toolbarExtra?: ReactNode;
  serverPagination?: ServerPaginationProps;
}) {
  const [globalSearch, setGlobalSearch] = useState("");
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [showFilters, setShowFilters] = useState(true);
  const [sortColIdx, setSortColIdx] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const filterRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});

  const selectOptionsByCol = useMemo(() => {
    const map: Record<number, string[]> = {};
    columns.forEach((col, idx) => {
      if (col.filter !== "select") return;
      if (col.filterOptions?.length) {
        map[idx] = col.filterOptions;
        return;
      }
      const unique = new Set<string>();
      for (const row of rows) {
        const val = (row.filterValues[idx] ?? "").trim();
        if (val && val !== "—") unique.add(val);
      }
      map[idx] = [...unique].sort((a, b) => a.localeCompare(b));
    });
    return map;
  }, [columns, rows]);

  const activeFilterCount = useMemo(() => {
    let count = globalSearch.trim() ? 1 : 0;
    for (const val of Object.values(colFilters)) {
      if (val.trim()) count += 1;
    }
    return count;
  }, [globalSearch, colFilters]);

  const filteredRows = useMemo(() => {
    const gq = globalSearch.trim().toLowerCase();
    return rows.filter((row) => {
      if (gq) {
        const matchesGlobal = row.filterValues.some((v) => v.toLowerCase().includes(gq));
        if (!matchesGlobal) return false;
      }
      for (let idx = 0; idx < columns.length; idx++) {
        const col = columns[idx]!;
        if (col.filter === "none") continue;
        const fVal = (colFilters[col.key] ?? "").trim().toLowerCase();
        if (!fVal) continue;
        const cellVal = (row.filterValues[idx] ?? "").trim().toLowerCase();
        if (col.filter === "select") {
          if (cellVal !== fVal) return false;
        } else if (!cellVal.includes(fVal)) {
          return false;
        }
      }
      return true;
    });
  }, [rows, columns, globalSearch, colFilters]);

  const sortedRows = useMemo(() => {
    if (sortColIdx === null) return filteredRows;
    const copy = [...filteredRows];
    copy.sort((a, b) => {
      const av = a.sortValues?.[sortColIdx] ?? a.filterValues[sortColIdx] ?? "";
      const bv = b.sortValues?.[sortColIdx] ?? b.filterValues[sortColIdx] ?? "";
      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv), undefined, {
          numeric: true,
          sensitivity: "base",
        });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filteredRows, sortColIdx, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const startIdx = (safePage - 1) * pageSize;
  const pagedRows = sortedRows.slice(startIdx, startIdx + pageSize);

  const pageNumbers = useMemo(() => {
    const nums: number[] = [];
    const start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, safePage + 2);
    for (let i = start; i <= end; i++) nums.push(i);
    return nums;
  }, [safePage, totalPages]);

  function toggleSort(idx: number, col: DataTableColumn) {
    if (col.filter === "none" && col.sortable === undefined) return;
    if (col.sortable === false) return;
    if (sortColIdx === idx) {
      if (sortDir === "asc") setSortDir("desc");
      else {
        setSortColIdx(null);
        setSortDir("asc");
      }
    } else {
      setSortColIdx(idx);
      setSortDir("asc");
    }
    setPage(1);
  }

  function focusColumnFilter(colKey: string) {
    if (!showFilters) {
      setShowFilters(true);
      setTimeout(() => filterRefs.current[colKey]?.focus(), 30);
    } else {
      filterRefs.current[colKey]?.focus();
    }
  }

  function clearAllFilters() {
    setGlobalSearch("");
    setColFilters({});
    setSortColIdx(null);
    setSortDir("asc");
    setPage(1);
  }

  return (
    <div className="datatable-wrapper">
      {(title || subtitle) && (
        <div className="datatable-heading">
          {title && <h2>{title}</h2>}
          {subtitle && <p className="datatable-subtitle">{subtitle}</p>}
        </div>
      )}

      <div className="datatable-toolbar">
        <div className="datatable-search-group">
          <label className="datatable-search-label">
            <span>Quick Search</span>
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
            />
          </label>
          <button
            type="button"
            className={`btn-toggle-filters ${showFilters ? "is-active" : ""}`}
            onClick={() => setShowFilters((v) => !v)}
            title={showFilters ? "Hide column filters" : "Show column filters"}
          >
            <Icon name="filter" className="btn-icon" />
            <span>{showFilters ? "Hide Filters" : "Filter Columns"}</span>
          </button>
          {activeFilterCount > 0 && (
            <button type="button" className="btn-clear-filters" onClick={clearAllFilters}>
              <Icon name="close" className="btn-icon" />
              <span>Clear Filters ({activeFilterCount})</span>
            </button>
          )}
          {toolbarExtra}
        </div>

        <div className="datatable-meta-group">
          <span className="datatable-count">
            Showing{" "}
            <strong>
              {sortedRows.length === 0 ? 0 : startIdx + 1}–
              {Math.min(startIdx + pageSize, sortedRows.length)}
            </strong>{" "}
            of <strong>{sortedRows.length}</strong>
            {sortedRows.length !== rows.length ? ` (filtered from ${rows.length})` : ""} records
          </span>
          <label className="datatable-size-select">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr className="dt-header-row">
              {columns.map((col, idx) => {
                const canSort = col.sortable ?? col.filter !== "none";
                const canFilter = col.filter !== "none";
                const activeSort = sortColIdx === idx;
                const hasFilter = Boolean((colFilters[col.key] ?? "").trim());
                return (
                  <th key={col.key} scope="col">
                    <div className="dt-header-cell">
                      {canSort ? (
                        <button
                          type="button"
                          className={`dt-sort-btn ${activeSort ? "is-sorted" : ""}`}
                          onClick={() => toggleSort(idx, col)}
                          title={`Click to sort by ${col.label}${activeSort ? ` (${sortDir})` : ""}`}
                        >
                          <span>{col.label}</span>
                          {activeSort && (
                            <span className="dt-sort-badge">
                              {sortDir === "asc" ? "A–Z" : "Z–A"}
                            </span>
                          )}
                        </button>
                      ) : (
                        <span className="dt-static-header">{col.label}</span>
                      )}
                      {canFilter && (
                        <button
                          type="button"
                          className={`dt-filter-icon-btn ${hasFilter ? "is-active" : ""}`}
                          onClick={() => focusColumnFilter(col.key)}
                          title={`Filter by ${col.label}`}
                          aria-label={`Filter by ${col.label}`}
                        >
                          <Icon name="filter" className="dt-funnel-icon" />
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
            {showFilters && (
              <tr className="dt-filter-row">
                {columns.map((col, idx) => {
                  if (col.filter === "none") {
                    return <th key={`${col.key}-filter`} aria-label={`${col.label} filter`} />;
                  }
                  const val = colFilters[col.key] ?? "";
                  if (col.filter === "select") {
                    const opts = selectOptionsByCol[idx] ?? [];
                    return (
                      <th key={`${col.key}-filter`}>
                        <select
                          ref={(el) => {
                            filterRefs.current[col.key] = el;
                          }}
                          className="dt-col-filter"
                          aria-label={`Filter by ${col.label}`}
                          value={val}
                          onChange={(e) => {
                            setColFilters((prev) => ({ ...prev, [col.key]: e.target.value }));
                            setPage(1);
                          }}
                        >
                          <option value="">All</option>
                          {opts.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </th>
                    );
                  }
                  return (
                    <th key={`${col.key}-filter`}>
                      <input
                        ref={(el) => {
                          filterRefs.current[col.key] = el;
                        }}
                        type="search"
                        className="dt-col-filter"
                        aria-label={`Filter ${col.label}`}
                        value={val}
                        onChange={(e) => {
                          setColFilters((prev) => ({ ...prev, [col.key]: e.target.value }));
                          setPage(1);
                        }}
                        placeholder={col.filterPlaceholder ?? `Filter ${col.label.toLowerCase()}…`}
                      />
                    </th>
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody>
            {pagedRows.length > 0 ? (
              pagedRows.map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, cIdx) => (
                    <td key={`${row.id}-${columns[cIdx]?.key ?? cIdx}`}>{cell}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="dt-empty-cell">
                  {emptyMessage}{" "}
                  {activeFilterCount > 0 && (
                    <button type="button" className="dt-inline-reset" onClick={clearAllFilters}>
                      <Icon name="close" className="btn-icon" />
                      <span>Reset filters</span>
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <nav className="pagination" aria-label="Table pagination">
        <span>
          Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> · {sortedRows.length}{" "}
          records shown
        </span>
        <div className="actions">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(1)}
            aria-label="First page"
          >
            « First
          </button>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(safePage - 1)}
          >
            Previous
          </button>
          {pageNumbers.map((n) => (
            <button
              key={n}
              type="button"
              className={n === safePage ? "btn-primary" : ""}
              aria-current={n === safePage ? "page" : undefined}
              onClick={() => setPage(n)}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage(safePage + 1)}
          >
            Next
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage(totalPages)}
            aria-label="Last page"
          >
            Last »
          </button>
        </div>
      </nav>

      {serverPagination && serverPagination.total > rows.length && (
        <div className="dt-server-pager">
          <small>
            Loaded batch of {rows.length} from {serverPagination.total} total database records:
          </small>
          <PaginationNav {...serverPagination} />
        </div>
      )}
    </div>
  );
}
