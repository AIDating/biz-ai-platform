import Link from "next/link";

export const RED = "#E10600";
export const INK = "#111111";

/** Text-only wordmark: Red (#E10600) + Line (#111), no space, no icon. */
export function RedLineWordmark({ className = "", light = false }: { className?: string; light?: boolean }) {
  if (light) {
    return <DashboardWordmark className={className} />;
  }
  return (
    <span className={`inline-flex items-baseline leading-none ${className}`} aria-label="RedLine">
      <span className="font-semibold tracking-tight" style={{ color: RED }}>
        <span className="text-[1.05em]">R</span>
        <span className="text-[0.92em] font-medium">ed</span>
      </span>
      <span className="font-semibold tracking-tight" style={{ color: INK }}>
        <span className="text-[1.05em]">L</span>
        <span className="text-[0.92em] font-medium">ine</span>
      </span>
    </span>
  );
}

/**
 * Dashboard chrome mark: tapered red swoosh over "RedL", Red in brand red, Line in white.
 * Same geometry on every viewport so the mark stays sharp at 390px and 1280px.
 */
export function DashboardWordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex flex-col items-start text-[1.2rem] leading-none ${className}`}
      aria-label="RedLine"
    >
      <svg
        viewBox="0 0 120 18"
        aria-hidden="true"
        className="block h-[0.5em] w-[62%] overflow-visible"
        shapeRendering="geometricPrecision"
      >
        <path d="M 2 14 C 34 2, 74 1, 114 9 L 111 13 C 73 5.5, 36 5.5, 4 15 Z" fill="#e10600" />
      </svg>
      <span className="-mt-[0.04em] font-bold leading-none tracking-[-0.03em]">
        <span style={{ color: "#e10600" }}>Red</span>
        <span style={{ color: "#ffffff" }}>Line</span>
      </span>
    </span>
  );
}

export function Logo({
  href = "/",
  className = "",
  light = false,
}: {
  href?: string;
  className?: string;
  light?: boolean;
}) {
  return (
    <Link href={href} className={`inline-flex items-center overflow-visible ${className}`}>
      {light ? (
        <DashboardWordmark />
      ) : (
        <RedLineWordmark className="text-[1.35rem]" />
      )}
    </Link>
  );
}
