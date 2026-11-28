import { type MonthlyStat } from "@/lib/services/dashboard";

/** Histogramme mono-série (demandes reçues par mois), avec info-bulle au survol et tableau accessible. */
export function MonthlyChart({ data }: { data: MonthlyStat[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const ticks = [max, Math.round(max / 2), 0].filter((v, i, a) => a.indexOf(v) === i);
  const total = data.reduce((s, d) => s + d.count, 0);
  return (
    <figure>
      <figcaption className="sr-only">Demandes de devis reçues par mois sur 12 mois ({total} au total)</figcaption>
      <div className="flex h-56 gap-3 sm:h-64" aria-hidden="true">
        <div className="flex flex-col justify-between pb-6 text-right text-xs text-muted-2 tabular-nums">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="relative flex flex-1 items-end gap-[2px] border-b border-white/15 pb-0">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-white/8" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-white/8" />
          {data.map((d) => (
            <div key={d.month} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="mx-auto w-full max-w-7 rounded-t-[5px] bg-[linear-gradient(180deg,var(--color-violet-300),var(--color-violet-600))] shadow-[0_0_18px_rgb(99_91_255_/.18)] transition-[filter,box-shadow] group-hover:brightness-125 group-hover:shadow-[0_0_22px_rgb(162_157_255_/.35)]"
                style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count > 0 ? 2 : 0 }}
              />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-xl border border-violet/25 bg-ink-2 px-3 py-2 text-xs whitespace-nowrap shadow-lift group-hover:block">
                <p className="font-semibold text-paper">{d.label}</p>
                <p className="text-muted">{d.count} demande{d.count > 1 ? "s" : ""} · {d.accepted} acceptée{d.accepted > 1 ? "s" : ""}</p>
              </div>
              <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[0.65rem] whitespace-nowrap text-muted-2">{d.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="h-6" />
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted hover:text-paper">Voir les données</summary>
        <table className="mt-3 w-full text-left text-xs">
          <thead>
            <tr className="text-muted"><th className="py-1">Mois</th><th>Demandes</th><th>Acceptées</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month} className="border-t border-white/5"><td className="py-1">{d.label}</td><td>{d.count}</td><td>{d.accepted}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
