"use client";

import Link from "next/link";
import { useState } from "react";
import type { MediaItem } from "@/lib/app/types";
import { ratingOf, yearOf } from "@/lib/app/types";
import { IconPlay, IconStar } from "@/components/icons";

function proxyImage(src: string): string {
  if (!src) return "";
  if (src.startsWith("/")) return `https://image.tmdb.org/t/p/w500${src}`;
  return src;
}

export function PosterImage({
  src,
  alt,
  className = "",
  sizes,
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = proxyImage(src);
  if (!url || failed) {
    return (
      <div
        className={`${className} flex items-center justify-center`}
        style={{ background: "linear-gradient(135deg,#1b2140,#10131f)" }}
      >
        <span className="font-display text-sm text-white/40 text-center px-3 leading-tight">{alt}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      sizes={sizes}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function MediaCard({
  item,
  variant = "poster",
  rank,
  showType = true,
}: {
  item: MediaItem;
  variant?: "poster" | "wide";
  rank?: number;
  showType?: boolean;
}) {
  const rating = ratingOf(item);
  const year = yearOf(item.releaseDate);
  const isSeries = item.isSeries || item.slug?.startsWith("tv-");
  const href = `/film/${item.slug}${isSeries ? "?type=tv" : ""}`;

  if (variant === "wide") {
    return (
      <Link href={href} className="group relative block overflow-hidden rounded-xl" style={{ background: "#171B2A" }}>
        <div className="relative aspect-video overflow-hidden">
          <PosterImage src={item.backdropPath || item.posterPath} alt={item.title} className="w-full h-full object-cover transition duration-500 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05070F] via-transparent to-transparent" />
          {rank !== undefined && (
            <span className="absolute top-2 left-2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: "rgba(123,44,191,.9)" }}>{rank}</span>
          )}
          {item.quality && (
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold" style={{ background: "rgba(5,7,15,.7)", border: "1px solid rgba(255,255,255,.2)" }}>{item.quality}</span>
          )}
          <div className="absolute bottom-0 inset-x-0 p-3">
            <p className="text-sm font-semibold leading-tight line-clamp-2">{item.title}</p>
            <div className="flex items-center gap-2 text-[12px]" style={{ color: "#A0AEC0" }}>
              {year && <span>{year}</span>}
              {rating && (
                <span className="flex items-center gap-1" style={{ color: "#22c55e" }}>
                  <IconStar className="w-3 h-3" /> {rating}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} className="group relative block" style={{ width: "100%" }}>
      <div className="relative overflow-hidden rounded-xl aspect-[2/3]" style={{ background: "#171B2A" }}>
        <PosterImage src={item.posterPath} alt={item.title} className="w-full h-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070F]/95 via-transparent to-transparent opacity-90" />
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition" style={{ background: "rgba(5,7,15,.4)" }}>
          <span className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: "#7B2CBF", boxShadow: "0 0 20px rgba(123,44,191,.6)" }}>
            <IconPlay className="w-5 h-5" />
          </span>
        </div>
        {rank !== undefined && (
          <span className="absolute top-2 left-2 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "rgba(123,44,191,.92)" }}>{rank}</span>
        )}
        <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
          {showType && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: isSeries ? "rgba(157,78,221,.9)" : "rgba(123,44,191,.9)" }}>
              {isSeries ? "SERIES" : "FILM"}
            </span>
          )}
          {item.quality && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: "rgba(5,7,15,.75)", border: "1px solid rgba(255,255,255,.2)" }}>{item.quality}</span>
          )}
        </div>
        {rating && (
          <span className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold" style={{ background: "rgba(5,7,15,.75)", color: "#22c55e" }}>
            <IconStar className="w-3 h-3" /> {rating}
          </span>
        )}
      </div>
      <div className="pt-2 px-0.5">
        <p className="text-[13px] font-semibold leading-tight line-clamp-2">{item.title}</p>
        <p className="text-[11.5px] mt-0.5" style={{ color: "#718096" }}>{year}{isSeries && item.numberOfSeasons ? ` · ${item.numberOfSeasons} Season` : ""}</p>
      </div>
    </Link>
  );
}

export function MediaGrid({ items }: { items: MediaItem[] }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-6">
      {items.map((item, i) => (
        <MediaCard key={`${item.slug}-${i}`} item={item} />
      ))}
    </div>
  );
}
