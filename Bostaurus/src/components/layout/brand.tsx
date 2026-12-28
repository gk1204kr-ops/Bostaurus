import Image from "next/image";

export function Brand({
  compact = false,
  variant = "full",
}: {
  compact?: boolean;
  variant?: "full" | "sidebar";
}) {
  if (variant === "sidebar") {
    return (
      <span
        className={`brand brand-sidebar${compact ? " brand-compact" : ""}`}
        role="img"
        aria-label="Bostaurus Lab — Agriculture Testing, Assured Results"
      >
        <span className="brand-mark" aria-hidden="true">
          <span className="brand-symbol">
            <Image
              src="/brand/bostaurus-logo-supplied.png"
              alt=""
              width={52}
              height={52}
              unoptimized
            />
          </span>
        </span>
        <span className="brand-wordmark" aria-hidden="true">
          BOSTAURUS LAB
          <span className="brand-caption">Agriculture Testing, Assured Results</span>
        </span>
      </span>
    );
  }
  return (
    <span className={`brand${compact ? " brand-compact" : ""}`}>
      <Image
        className="brand-artwork"
        src="/brand/bostaurus-logo-supplied.png"
        alt="Bostaurus Lab — BosTaurus Life Science Private Limited"
        width={1254}
        height={1254}
        loading="eager"
        unoptimized
      />
    </span>
  );
}
