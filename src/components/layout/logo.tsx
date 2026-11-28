import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden="true">
      <path d="M5 33 17 7h5L10 33z" fill="#635BFF" />
      <path d="M14 33 26 7h6L20 33z" fill="#635BFF" opacity=".55" />
      <circle cx="31" cy="30" r="4" fill="#D7F36A" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="ESIL Locations — accueil">
      <LogoMark className="transition-transform duration-500 group-hover:-rotate-6" />
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.35rem] font-extrabold tracking-tight">ESIL</span>
          <span className="mt-0.5 text-[0.6rem] font-bold tracking-[0.32em] text-muted uppercase">Locations</span>
        </span>
      ) : null}
    </Link>
  );
}
