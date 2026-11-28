"use client";

import { CalendarDays } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { todayInParis } from "@/lib/utils/dates";
import { Input } from "@/components/ui/form";

/** Dates de location partagées par tout le panier (et préremplies dans la demande de devis). */
export function PeriodPicker({ idPrefix = "period" }: { idPrefix?: string }) {
  const { cart, dispatch } = useCart();
  const period = cart.period ?? { start: "", end: "" };
  const today = todayInParis();
  const set = (next: Partial<typeof period>) => {
    const merged = { ...period, ...next };
    // Une fin antérieure au début est effacée plutôt que conservée incohérente.
    if (merged.start && merged.end && merged.end < merged.start) merged.end = "";
    dispatch({ type: "setPeriod", period: merged });
  };
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <CalendarDays className="size-4 text-lime" aria-hidden="true" />
        Dates de location
      </legend>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5 text-xs text-muted" htmlFor={`${idPrefix}-start`}>
          Du
          <Input id={`${idPrefix}-start`} type="date" min={today} value={period.start} onChange={(e) => set({ start: e.target.value })} />
        </label>
        <label className="space-y-1.5 text-xs text-muted" htmlFor={`${idPrefix}-end`}>
          Au
          <Input id={`${idPrefix}-end`} type="date" min={period.start || today} value={period.end} onChange={(e) => set({ end: e.target.value })} />
        </label>
      </div>
    </fieldset>
  );
}
