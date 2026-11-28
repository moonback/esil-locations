import { PRICE_UNIT_LABELS, type PriceUnitKey } from "@/config/business";
import { formatCents } from "@/lib/utils/money";
import { cn } from "@/lib/utils/cn";

export function Price({
  cents,
  regularCents,
  unit,
  note,
  size = "md",
  className,
}: {
  cents: number | null;
  regularCents?: number | null;
  unit: PriceUnitKey;
  note?: string | null;
  size?: "md" | "lg";
  className?: string;
}) {
  if (cents === null) {
    return <p className={cn("font-display font-bold text-paper/90", size === "lg" ? "text-3xl" : "text-lg", className)}>Sur devis</p>;
  }
  const onSale = regularCents !== null && regularCents !== undefined && regularCents > cents;
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <p className={cn("font-display font-extrabold tracking-tight text-paper", size === "lg" ? "text-4xl" : "text-xl")}>
        {formatCents(cents)}
        <span className={cn("ml-1 font-sans font-semibold text-muted", size === "lg" ? "text-base" : "text-xs")}>{PRICE_UNIT_LABELS[unit]}</span>
      </p>
      {onSale ? <s className="text-sm text-muted-2">{formatCents(regularCents)}</s> : null}
      {note ? <span className={cn("w-full text-muted", size === "lg" ? "text-sm" : "text-xs")}>{note}</span> : null}
    </div>
  );
}
