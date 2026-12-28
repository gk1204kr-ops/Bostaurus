"use client";

import { useId, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { Distribution } from "@/server/modules/dashboard/service";
import { statusTone } from "@/components/ui/status-badge";

const number = (value: number) => value.toLocaleString("en-IN");
const colors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];
const dateLabel = (date: string) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export function BookingOverview({
  series,
  days,
}: {
  series: { date: string; value: number }[];
  days: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const max = Math.max(4, Math.ceil(Math.max(...series.map((point) => point.value), 0) / 4) * 4);
  const points = series.map((point, index) => ({
    ...point,
    x: 38 + (index / Math.max(series.length - 1, 1)) * 524,
    y: 184 - (point.value / max) * 156,
  }));
  const path = points.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" ");
  const sum = series.reduce((value, point) => value + point.value, 0);
  const selected = active === null ? null : points[active];
  return (
    <section
      className="dashboard-card booking-card"
      aria-labelledby={`${id}-heading`}
      aria-busy={pending}
    >
      <div className="card-heading">
        <h2 id={`${id}-heading`}>Booking Overview</h2>
        <label className="range-label">
          <span className="sr-only">Booking date range</span>
          <select
            value={days}
            disabled={pending}
            onChange={(event) => {
              const value = event.target.value;
              setActive(null);
              startTransition(() => router.push(`/admin?days=${value}`, { scroll: false }));
            }}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </label>
      </div>
      <div className="chart-caption">
        <span>
          <strong>{number(sum)}</strong> bookings in this period
        </span>
        <span className="chart-legend-dot">Daily bookings · UTC</span>
      </div>
      <div className="area-chart">
        <svg
          viewBox="0 0 580 220"
          role="img"
          aria-label={`Daily bookings over the last ${days} days. ${sum} total. Exact values available below.`}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity=".28" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity=".025" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((tick) => (
            <g key={tick}>
              <line
                x1="38"
                x2="562"
                y1={184 - tick * 39}
                y2={184 - tick * 39}
                className="chart-grid-line"
              />
              <text x="28" y={188 - tick * 39} textAnchor="end" className="chart-axis">
                {number((max * tick) / 4)}
              </text>
            </g>
          ))}
          <path d={`${path} L562,184 L38,184 Z`} fill={`url(#${id})`} />
          <path
            d={path}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {points.map((point, index) => (
            <g key={point.date}>
              {(index === 0 ||
                index === points.length - 1 ||
                index % Math.ceil(points.length / 6) === 0) && (
                <text
                  x={point.x}
                  y="209"
                  textAnchor={
                    index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"
                  }
                  className="chart-axis"
                >
                  {dateLabel(point.date)}
                </text>
              )}
              <circle cx={point.x} cy={point.y} r={days === 7 ? 3.5 : 2} fill="var(--accent)" />
              <circle
                cx={point.x}
                cy={point.y}
                r="9"
                fill="transparent"
                tabIndex={0}
                aria-label={`${dateLabel(point.date)}: ${point.value} bookings`}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
              >
                <title>{`${dateLabel(point.date)}: ${point.value} bookings`}</title>
              </circle>
            </g>
          ))}
          {selected && (
            <g pointerEvents="none">
              <rect
                x={Math.min(Math.max(selected.x - 62, 38), 430)}
                y={Math.max(selected.y - 38, 0)}
                width="132"
                height="27"
                rx="5"
                fill="var(--heading)"
              />
              <text
                x={Math.min(Math.max(selected.x - 62, 38), 430) + 66}
                y={Math.max(selected.y - 38, 0) + 18}
                textAnchor="middle"
                fill="var(--surface)"
                fontSize="11"
              >
                {dateLabel(selected.date)} · {selected.value} bookings
              </text>
            </g>
          )}
        </svg>
        {sum === 0 && <span className="chart-empty-note">No bookings in this period</span>}
      </div>
      <details className="chart-data">
        <summary>View daily values</summary>
        <div className="table-scroll">
          <table>
            <caption className="sr-only">Daily bookings in UTC</caption>
            <thead>
              <tr>
                <th>Date</th>
                <th>Bookings</th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.date}>
                  <td>{dateLabel(point.date)}</td>
                  <td>{number(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function DonutChart({
  data,
  totalLabel = "Total",
  emptyLabel = "No data yet",
}: {
  data: Distribution[];
  totalLabel?: string;
  emptyLabel?: string;
}) {
  const sorted = data.filter((row) => row.value > 0);
  const rows =
    sorted.length > 6
      ? [
          ...sorted.slice(0, 5),
          {
            key: "other",
            label: "Other categories",
            value: sorted.slice(5).reduce((sum, row) => sum + row.value, 0),
          },
        ]
      : sorted;
  const sum = rows.reduce((value, row) => value + row.value, 0);
  let offset = 0;
  const stops = rows.map((row, i) => {
    const start = offset;
    offset += (row.value / sum) * 100;
    return `${colors[i % colors.length]} ${start}% ${offset}%`;
  });
  return (
    <div className="donut-layout">
      <div
        className="donut"
        role="img"
        aria-label={sum ? rows.map((row) => `${row.label}: ${row.value}`).join(", ") : emptyLabel}
        style={{ background: sum ? `conic-gradient(${stops.join(",")})` : "var(--primary-soft)" }}
      >
        <div className="donut-hole">
          <span>{totalLabel}</span>
          <strong>{number(sum)}</strong>
        </div>
      </div>
      <ul className="chart-legend">
        {rows.length ? (
          rows.map((row, i) => (
            <li
              key={row.key}
              title={`${row.label}: ${row.value} (${((row.value / sum) * 100).toFixed(1)}%)`}
            >
              <span className="legend-swatch" style={{ background: colors[i % colors.length] }} />
              <span>{row.label}</span>
              <strong>
                {number(row.value)}
                <small>{((row.value / sum) * 100).toFixed(1)}%</small>
              </strong>
            </li>
          ))
        ) : (
          <li className="chart-empty">{emptyLabel}</li>
        )}
      </ul>
    </div>
  );
}

export function StatusBars({ data, states }: { data: Distribution[]; states?: string[] }) {
  const rows = states
    ? states.map(
        (key) =>
          data.find((row) => row.key === key) ?? {
            key,
            label: key
              .toLowerCase()
              .replaceAll("_", " ")
              .replace(/\bawaiting\b/g, "pending")
              .replace(/^./, (c) => c.toUpperCase()),
            value: 0,
          },
      )
    : data;
  const sum = rows.reduce((value, row) => value + row.value, 0);
  return (
    <div className="status-bars">
      {rows.map((row) => (
        <div className="status-bar-row" key={row.key}>
          <div>
            <span>{row.label}</span>
            <strong>{number(row.value)}</strong>
          </div>
          <div
            className="status-track"
            role="meter"
            aria-label={row.label}
            aria-valuenow={row.value}
            aria-valuemin={0}
            aria-valuemax={Math.max(sum, 1)}
            aria-valuetext={`${row.value} of ${sum}`}
          >
            <span
              style={
                {
                  width: `${sum ? (row.value / sum) * 100 : 0}%`,
                  "--bar-color": `var(--${({ neutral: "muted", info: "accent" } as Record<string, string>)[statusTone(row.key)] ?? statusTone(row.key)})`,
                } as CSSProperties
              }
            />
          </div>
        </div>
      ))}
      {sum === 0 && <p className="chart-empty">No records in your scope yet.</p>}
    </div>
  );
}
