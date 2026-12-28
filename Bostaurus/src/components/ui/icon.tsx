import type { CSSProperties } from "react";

const paths = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  customers:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  bookings: "M5 4h14v16H5z M8 2v4 M16 2v4 M5 9h14 M9 14l2 2 4-4",
  samples: "M9 3h6 M10 3v10l-5 6a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-6V3 M8 16h8 M11 18h.01",
  intake: "M4 8h16v12H4z M8 4h8 M12 3v11 M9 11l3 3 3-3",
  shipments:
    "M2 5h12v12H2z M14 9h4l4 4v4h-8 M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  pickup: "M3 9l9-6 9 6 M5 8v12h14V8 M9 20v-7h6v7",
  laboratory: "M7 3h7 M9 3v10a3 3 0 0 0 6 0V3 M5 21h14 M5 17a7 7 0 0 0 14-4 M15 9h4",
  reports: "M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h6",
  payments: "M3 5h18v14H3z M3 9h18 M7 15h3 M16 14v2",
  categories: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M17.5 14v7 M14 17.5h7",
  parameters: "M5 3v18 M12 3v18 M19 3v18 M2 8h6 M9 16h6 M16 8h6",
  packages: "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 5 9-5 M12 12v9 M7 5l10 5",
  zones: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16",
  audit: "M8 4h12v17H4V4h4 M8 2h8v4H8z M8 10h8 M8 14h8 M8 18h5",
  analytics: "M3 3v18h18 M7 15l4-5 4 3 6-8",
  search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  chevron: "M9 5l7 7-7 7",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12 M18 6L6 18",
  arrow: "M5 12h14 M14 7l5 5-5 5",
  clock: "M12 8v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  check: "M5 12l4 4L19 6",
  leaf: "M20 3C8 2 2 8 6 16c8 4 14-2 14-13z M4 21L16 8",
  cms: "M4 4h16v16H4z M4 9h16 M9 9v11",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M2 12h20 M12 2a14 14 0 0 1 0 20 M12 2a14 14 0 0 0 0 20",
  image: "M4 5h16v14H4z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 19",
  inbox: "M4 4h16v16H4z M4 13h5l2 3h2l2-3h5",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9.5 9a2.5 2.5 0 0 1 5 .8c0 1.7-2.5 2.2-2.5 3.7 M12 17h.01",
  filter: "M3 4h18l-7 8v6l-4 2v-8L3 4z",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z",
  trash: "M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6",
  power: "M12 2v10 M18.36 6.64a9 9 0 1 1-12.73 0",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z",
  download: "M12 3v12 M7 10l5 5 5-5 M5 21h14",
  plus: "M12 5v14 M5 12h14",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M4.93 19.07l1.41-1.41 M17.66 6.34l1.41-1.41",
  toggle: "M16 7H8a5 5 0 0 0 0 10h8a5 5 0 0 0 0-10z M16 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4z",
} as const;

export type IconName = keyof typeof paths;
export function Icon({
  name,
  className = "",
  style,
}: {
  name: IconName;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`icon ${className}`}
      style={style}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
