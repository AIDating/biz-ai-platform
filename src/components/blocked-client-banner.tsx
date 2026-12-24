export function BlockedClientBanner({ message }: { message: string }) {
  return (
    <p className="rounded-2xl border border-[#e10600]/50 bg-[#e10600]/12 px-3 py-2 text-sm text-[#ffb4b0]">
      {message}
    </p>
  );
}
