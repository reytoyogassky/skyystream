"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MediaItem } from "@/lib/app/types";
import { ratingOf, yearOf } from "@/lib/app/types";
import { PosterImage } from "@/components/media-card";
import { IconPlay, IconPlus, IconStar } from "@/components/icons";
import { useLibrary } from "@/components/library-provider";

function gradientLayers() {
  return (
    <>
      <div
        className="absolute top-0 right-0 w-[800px] h-[800px] rounded-full"
        style={{ filter: "blur(120px)", opacity: 0.3, background: "radial-gradient(circle,rgba(123,44,191,.6),transparent 70%)" }}
      />
      <div
        className="absolute bottom-0 left-0 w-[600px] h-[600px] rounded-full"
        style={{ filter: "blur(100px)", opacity: 0.2, background: "radial-gradient(circle,rgba(157,78,221,.5),transparent 70%)" }}
      />
      <div
        className="absolute inset-0 opacity-65"
        style={{ background: "radial-gradient(ellipse at 72% 38%,#3B2A66 0%,#1B2140 45%,#10131F 100%)" }}
      />
    </>
  );
}

export function Hero({ items, loading }: { items: MediaItem[]; loading: boolean }) {
  const [index, setIndex] = useState(0);
  const { inList, toggleList } = useLibrary();

  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 9000);
    return () => clearInterval(t);
  }, [items.length]);

  const item = items[index];

  return (
    <section
      className="relative overflow-hidden"
      style={{
        height: "min(82vh, 700px)",
        background: "linear-gradient(135deg,#05070F 0%,#0D1120 50%,#020308 100%)",
      }}
    >
      {gradientLayers()}
      {item?.backdropPath && (
        <div className="absolute inset-0">
          <PosterImage src={item.backdropPath} alt={item.title} className="w-full h-full object-cover opacity-50" />
        </div>
      )}
      <div className="absolute inset-0" style={{ background: "linear-gradient(90deg,rgba(5,7,15,.92) 0%,rgba(5,7,15,.58) 30%,rgba(5,7,15,.12) 60%,transparent 80%)" }} />
      <div className="absolute inset-0" style={{ background: "linear-gradient(0deg,rgba(5,7,15,.95) 0%,rgba(5,7,15,.25) 22%,transparent 50%)" }} />

      <div className="relative h-full flex items-end pb-16 lg:pb-24 px-4 lg:px-12">
        {loading || !item ? (
          <div className="w-full max-w-xl space-y-4">
            <div className="skeleton h-6 w-28 rounded-full" />
            <div className="skeleton h-12 w-3/4 rounded-lg" />
            <div className="skeleton h-4 w-full rounded" />
            <div className="skeleton h-4 w-2/3 rounded" />
            <div className="flex gap-3 pt-2">
              <div className="skeleton h-14 w-44 rounded-2xl" />
              <div className="skeleton h-14 w-36 rounded-2xl" />
            </div>
          </div>
        ) : (
          <div className="w-full max-w-2xl fade-in" key={item.slug}>
            <div className="flex items-center gap-3 mb-4">
              <span
                className="px-4 py-2 rounded-full text-[11px] font-bold tracking-widest"
                style={{
                  background: "linear-gradient(135deg,rgba(123,44,191,.3),rgba(157,78,221,.2))",
                  border: "1px solid rgba(157,78,221,.4)",
                  boxShadow: "0 4px 16px rgba(123,44,191,.3)",
                }}
              >
                UNGGULAN
              </span>
              {ratingOf(item) && (
                <span
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold"
                  style={{ background: "rgba(0,0,0,.3)", border: "1px solid rgba(255,255,255,.1)", color: "#22c55e" }}
                >
                  <IconStar className="w-4 h-4" /> {ratingOf(item)}
                </span>
              )}
            </div>

            <h1 className="font-display font-black leading-[1.05] tracking-tight mb-2 text-[34px] sm:text-5xl lg:text-6xl">
              {item.title}
            </h1>

            <div className="flex items-center gap-3 text-sm flex-wrap mb-3" style={{ color: "rgba(255,255,255,.7)" }}>
              {yearOf(item.releaseDate) && <span className="font-semibold">{yearOf(item.releaseDate)}</span>}
              {item.isSeries ? (
                <span>{item.numberOfSeasons ? `${item.numberOfSeasons} Season` : "Series"}</span>
              ) : (
                item.runtime > 0 && <span>{Math.floor(item.runtime / 60)}j {item.runtime % 60}m</span>
              )}
              {item.quality && (
                <span className="px-2 py-0.5 rounded-md text-[12px] font-semibold" style={{ border: "1px solid rgba(255,255,255,.3)" }}>
                  {item.quality}
                </span>
              )}
              {item.country && <span>{item.country}</span>}
            </div>

            {item.genres?.length > 0 && (
              <div className="flex gap-2 mb-3 flex-wrap">
                {item.genres.slice(0, 3).map((g) => (
                  <span
                    key={g.id || g.name}
                    className="px-3 py-1 rounded-full text-[13px] font-medium"
                    style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.12)" }}
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {item.overview && (
              <p className="text-sm sm:text-[15px] leading-relaxed line-clamp-3 mb-5 max-w-xl" style={{ color: "#CBD5E0" }}>
                {item.overview}
              </p>
            )}

            <div className="flex gap-3">
              <Link
                href={`/tonton/${item.slug}${item.isSeries ? "?type=tv" : ""}`}
                className="flex items-center justify-center gap-2.5 h-14 px-7 rounded-2xl font-bold text-[15px]"
                style={{
                  background: "linear-gradient(135deg,#7B2CBF 0%,#9D4EDD 100%)",
                  boxShadow: "0 8px 24px rgba(123,44,191,.5)",
                }}
              >
                <IconPlay className="w-5 h-5" /> Tonton Sekarang
              </Link>
              <button
                onClick={() => toggleList(item)}
                className="flex items-center gap-2.5 h-14 px-6 rounded-2xl font-semibold text-[15px]"
                style={{ background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)" }}
              >
                <IconPlus className="w-5 h-5" /> {inList(item.slug) ? "Tersimpan" : "Daftar Saya"}
              </button>
            </div>
          </div>
        )}
      </div>

      {items.length > 1 && (
        <div className="absolute bottom-6 right-4 lg:right-12 flex gap-1.5">
          {items.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              className="h-1.5 rounded-full transition-all"
              style={{ width: i === index ? 24 : 8, background: i === index ? "#9D4EDD" : "rgba(255,255,255,.3)" }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
