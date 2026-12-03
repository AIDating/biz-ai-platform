import { Card, CardContent } from "@/components/ui/card";

/**
 * Statistic card for channel modules. Shows `value` when real data exists;
 * otherwise a dash and a hint, never an invented number.
 */
export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value?: string | number | null;
  hint: string;
}) {
  const hasValue = value !== undefined && value !== null && value !== "";
  return (
    <Card className="h-full">
      <CardContent className="space-y-2 pt-5">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <p className="font-display text-4xl leading-none" aria-label={hasValue ? undefined : hint}>
          {hasValue ? value : "—"}
        </p>
        {hasValue ? null : <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
