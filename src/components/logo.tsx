import Link from "next/link";

export const RED = "#E10600";
export const INK = "#111111";

/** Text-only wordmark: Red (#E10600) + Line (#111 or white on dark), no space, no icon. */
export function RedLineWordmark({ className = "", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <span className={`inline-flex items-baseline leading-none ${className}`} aria-label="RedLine">
      <span className="font-semibold tracking-tight" style={{ color: RED }}>
        <span className="text-[1.05em]">R</span>
        <span className="text-[0.92em] font-medium">ed</span>
      </span>
      <span className="font-semibold tracking-tight" style={{ color: tone === "dark" ? "#ffffff" : INK }}>
        <span className="text-[1.05em]">L</span>
        <span className="text-[0.92em] font-medium">ine</span>
      </span>
    </span>
  );
}

/** Exact homepage mark: tapered red swoosh over Red, Line in white. */
export function RedLineSwooshLogo({
  href = "/dashboard",
  className = "",
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link href={href} className={`relative inline-flex items-baseline leading-none ${className}`} aria-label="RedLine">
      <svg className="pointer-events-none absolute left-0 top-[-0.38em] h-[0.5em] w-[66%] overflow-visible" viewBox="0 0 120 18" aria-hidden="true">
        <path d="M 2 14 C 34 2, 74 1, 114 9 L 111 13 C 73 5.5, 36 5.5, 4 15 Z" fill="#e10600" />
      </svg>
      <span className="font-bold tracking-[-0.03em] text-[#e10600]">Red</span>
      <span className="font-bold tracking-[-0.03em] text-white">Line</span>
    </Link>
  );
}

export function Logo({
  href = "/",
  className = "",
}: {
  href?: string;
  className?: string;
  light?: boolean;
}) {
  return (
    <Link href={href} className={`inline-flex items-center ${className}`}>
      <RedLineWordmark className="text-[1.35rem]" />
    </Link>
  );
}
