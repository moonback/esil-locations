"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ProductImageView } from "@/types/catalog";
import { cn } from "@/lib/utils/cn";
import { ProductVisual } from "./product-visual";

export function ProductGallery({ images, name, hint }: { images: ProductImageView[]; name: string; hint: string }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? null;
  const go = (delta: number) => setIndex((i) => (i + delta + images.length) % images.length);
  return (
    <div className="space-y-3">
      <div className="group relative overflow-hidden rounded-[2rem] border border-white/8">
        <ProductVisual image={current} name={name} hint={hint} priority sizes="(min-width: 1024px) 55vw, 100vw" className="aspect-square sm:aspect-[5/4]" imgClassName="transition-transform duration-700 group-hover:scale-[1.03]" />
        {images.length > 1 ? (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute top-1/2 left-4 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-ink/70 backdrop-blur transition hover:bg-ink" aria-label="Image précédente">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" onClick={() => go(1)} className="absolute top-1/2 right-4 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-ink/70 backdrop-blur transition hover:bg-ink" aria-label="Image suivante">
              <ChevronRight className="size-5" />
            </button>
            <span className="absolute right-4 bottom-4 rounded-full bg-ink/70 px-3 py-1 text-xs font-semibold backdrop-blur" aria-live="polite">
              {index + 1} / {images.length}
            </span>
          </>
        ) : null}
      </div>
      {images.length > 1 ? (
        <ul className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Afficher l'image ${i + 1}`}
                aria-current={i === index}
                className={cn("relative block size-20 overflow-hidden rounded-2xl border-2 transition", i === index ? "border-lime" : "border-transparent opacity-60 hover:opacity-100")}
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
