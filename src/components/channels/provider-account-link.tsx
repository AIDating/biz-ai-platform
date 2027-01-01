import { Button } from "@/components/ui/button";

/** Opens the provider's account or key page in a new tab. */
export function ProviderAccountLink({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild size="sm" variant="outline">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    </Button>
  );
}
