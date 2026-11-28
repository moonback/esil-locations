import Image from "next/image";
import { createElement } from "react";
import { Boxes, Gamepad2, Lightbulb, Package, Sparkles, Speaker, Tv, Tent } from "lucide-react";
import { type ProductImageView } from "@/types/catalog";
import { normalizeSearch } from "@/lib/utils/text";
import { cn } from "@/lib/utils/cn";

const ICON_RULES = [
  { re: /son|micro|enceinte|console|platine|ampli|caisson|sono|karaoke/, Icon: Speaker },
  { re: /lumi|eclair|lyre|laser|projecteur|led|strob|fumee|bulle|neige|facette/, Icon: Lightbulb },
  { re: /borne|arcade|jeu|game|flipper|simulat|hockey|baby|flechette|ping|basket|pince|dance/, Icon: Gamepad2 },
  { re: /deco/, Icon: Sparkles },
  { re: /pack|formule/, Icon: Package },
  { re: /video|ecran|tv|mur/, Icon: Tv },
  { re: /tente|structure|gonflable/, Icon: Tent },
];

function iconFor(hint: string) {
  const key = normalizeSearch(hint);
  return ICON_RULES.find((r) => r.re.test(key))?.Icon ?? Boxes;
}

function hueFor(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % 360;
}

/** Image produit optimisée, ou visuel de repli graphique tant qu'aucune photo n'est disponible. */
export function ProductVisual({
  image,
  name,
  hint,
  sizes = "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 100vw",
  priority = false,
  className,
  imgClassName,
}: {
  image: ProductImageView | null;
  name: string;
  hint: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  if (image) {
    return (
      <div className={cn("relative overflow-hidden bg-surface", className)}>
        <Image src={image.url} alt={image.alt || name} fill sizes={sizes} priority={priority} className={cn("object-cover", imgClassName)} />
      </div>
    );
  }
  const hue = hueFor(name);
  return (
    <div
      className={cn("relative grid place-items-center overflow-hidden bg-surface", className)}
      style={{
        backgroundImage: `radial-gradient(120% 90% at 20% 0%, hsl(${(hue % 60) + 230} 90% 62% / 0.35), transparent 60%), radial-gradient(80% 70% at 100% 100%, hsl(74 85% 68% / 0.14), transparent 60%)`,
      }}
      role="img"
      aria-label={`${name} — photo à venir`}
    >
      <div className="grid-lines absolute inset-0 opacity-60" aria-hidden="true" />
      {createElement(iconFor(`${hint} ${name}`), { className: cn("relative size-14 text-paper/70 transition-transform duration-700", imgClassName), strokeWidth: 1.25, "aria-hidden": true })}
    </div>
  );
}
