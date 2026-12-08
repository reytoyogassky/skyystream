"use client";

import { useRef, type ReactNode } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";

export function SectionHeader({
  title,
  action,
  actionHref,
}: {
  title: string;
  action?: string;
  actionHref?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-3.5">
      <h2 className="font-display text-lg sm:text-xl md:text-2xl font-semibold m-0">{title}</h2>
      {action && actionHref && (
        <a href={actionHref} className="text-xs sm:text-sm font-semibold" style={{ color: "#C9A0FF" }}>
          {action}
        </a>
      )}
    </div>
  );
}

export function Carousel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="relative group/carousel">
      <div
        ref={ref}
        className="flex gap-4 overflow-x-auto no-scrollbar pb-1"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {children}
      </div>
      <button
        onClick={() => scrollBy(-1)}
        aria-label="Sebelumnya"
        className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 w-10 h-10 rounded-full items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition"
        style={{ background: "rgba(5,7,15,.8)", border: "1px solid rgba(255,255,255,.15)" }}
      >
        <IconChevronLeft className="w-5 h-5" />
      </button>
      <button
        onClick={() => scrollBy(1)}
        aria-label="Berikutnya"
        className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-3 w-10 h-10 rounded-full items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition"
        style={{ background: "rgba(5,7,15,.8)", border: "1px solid rgba(255,255,255,.15)" }}
      >
        <IconChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="w-[130px] shrink-0">
      <div className="skeleton aspect-[2/3] rounded-xl" />
      <div className="skeleton h-3 w-4/5 mt-2 rounded" />
      <div className="skeleton h-2.5 w-2/5 mt-1.5 rounded" />
    </div>
  );
}

export function SkeletonRow({ count = 6 }: { count?: number }) {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}
