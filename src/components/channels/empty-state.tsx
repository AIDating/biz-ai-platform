import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Honest empty state with optional working links (no disabled or decorative buttons). */
export function EmptyState({
  title,
  body,
  actions = [],
}: {
  title: string;
  body: string;
  actions?: { href: string; label: string; variant?: "default" | "outline" | "brass" }[];
}) {
  return (
    <div className="rounded-lg border border-dashed border-[#dedede] bg-[#fafafa] px-5 py-10 text-center">
      <h3 className="font-display text-2xl">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">{body}</p>
      {actions.length > 0 ? (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {actions.map((action) => (
            <Button key={action.href} asChild size="sm" variant={action.variant ?? "brass"}>
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
