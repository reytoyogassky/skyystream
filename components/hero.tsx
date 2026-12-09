"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Info, Play } from "lucide-react";
import type { MediaItem } from "@/lib/app/types";
import { yearOf } from "@/lib/app/types";
import { PosterImage } from "@/components/media-card";

function tmdbImage(src: string, size = "w1280"): string {
  if (!src) return "";
  if (src.startsWith("http") || src.startsWith("/api/")) return src;
  if (src.startsWith("/")) return `https://image.tmdb.org/t/p/${size}${src}`;
  return src;
}

function gradientLayers() {
  return (
    <>
      <div
        className="absolute top-0 right-0 w-[800px] h-[800px] rounded-full"
        style={{
          filter: "blur(120px)",
          opacity: 0.3,
          background: "radial-gradient(circle,rgba(123,44,191,.6),transparent 70%)",
          animation: "floatOrb 20s ease-in-out infinite",
        }}
      />
      <div
        className="absolute bottom-0 left-0 w-[600px] h-[600px] rounded-full"
        style={{
          filter: "blur(100px)",
          opacity: 0.2,
          background: "radial-gradient(circle,rgba(157,78,221,.5),transparent 70%)",
          animation: "floatOrb 15s ease-in-out infinite reverse",
        }}
      />
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(135deg,#05070F 0%,#0D1120 50%,#020308 100%)" }}
      />
    </>
  );
}

export function Hero({ items, loading }: { items: MediaItem[]; loading: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 9000);
    return () => clearInterval(t);
  }, [items.length]);

  const item = items[index % Math.max(items.length, 1)];
  const rating = item ? parseFloat(item.voteAverage || "0") : 0;
  const logo = item?.logoPath || null;

  return (
    <section
      className="relative overflow-hidden -mt-[76px] lg:-mt-[84px]"
      style={{ minHeight: "100dvh" }}
    >
      {gradientLayers()}
      {item?.backdropPath && (
        <div
          key={`backdrop-${item.slug}`}
          className="absolute inset-0"
          style={{ animation: "heroFade 0.8s ease-in-out" }}
        >
          <PosterImage
            src={tmdbImage(item.backdropPath, "w1280")}
            alt={item.title}
            className="w-full h-full object-cover opacity-65 [object-position:center_20%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg,rgba(5,7,15,.92) 0%,rgba(5,7,15,.58) 25%,rgba(5,7,15,.12) 50%,transparent 70%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(0deg,rgba(5,7,15,.82) 0%,rgba(5,7,15,.24) 15%,transparent 40%)",
            }}
          />
        </div>
      )}

      <div
        className="relative flex items-center"
        style={{
          minHeight: "100dvh",
          padding: "clamp(100px,15vw,160px) clamp(16px,5vw,40px) clamp(56px,8vw,80px)",
        }}
      >
        {loading || !item ? (
          <div className="w-full max-w-[720px] space-y-5">
            <div className="skeleton h-8 w-32 rounded-full" />
            <div className="skeleton h-14 w-3/4 rounded-lg" />
            <div className="skeleton h-5 w-1/2 rounded" />
            <div className="skeleton h-4 w-full rounded" />
            <div className="skeleton h-4 w-2/3 rounded" />
            <div className="flex gap-3 pt-2">
              <div className="skeleton h-14 w-44 rounded-2xl" />
              <div className="skeleton h-14 w-40 rounded-2xl" />
            </div>
          </div>
        ) : (
          <div
            key={`content-${item.slug}`}
            className="max-w-[720px]"
            style={{ animation: "heroFade 0.8s ease-in-out" }}
          >
            <div className="flex items-center gap-3 mb-6 flex-wrap">
              <span
                className="px-4 py-2 rounded-full text-[11px] font-bold tracking-widest"
                style={{
                  background:
                    "linear-gradient(135deg,rgba(123,44,191,.3),rgba(157,78,221,.2))",
                  border: "1px solid rgba(157,78,221,.4)",
                  boxShadow: "0 4px 16px rgba(123,44,191,.3)",
                  backdropFilter: "blur(18px)",
                  WebkitBackdropFilter: "blur(18px)",
                }}
              >
                UNGGULAN
              </span>
              {rating > 0 && (
                <span
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-bold"
                  style={{
                    background: "rgba(0,0,0,.3)",
                    border: "1px solid rgba(255,255,255,.1)",
                    backdropFilter: "blur(18px)",
                    WebkitBackdropFilter: "blur(18px)",
                  }}
                >
                  <span style={{ color: "#facc15" }}>★</span>
                  {rating.toFixed(1).replace(".", ",")}
                </span>
              )}
            </div>

            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tmdbImage(logo, "w500")}
                alt={item.title}
                className="mb-5"
                style={{
                  maxWidth: "min(420px, 70vw)",
                  height: "auto",
                  filter: "drop-shadow(0 4px 24px rgba(0,0,0,.8))",
                }}
              />
            ) : (
              <h1
                className="m-0 mb-5 font-display font-black"
                style={{
                  fontSize: "clamp(42px,5.5vw,72px)",
                  lineHeight: 1,
                  letterSpacing: "-0.03em",
                  textShadow: "0 4px 24px rgba(0,0,0,.5)",
                }}
              >
                {item.title}
              </h1>
            )}

            <div className="flex items-center gap-3 mb-6 text-[14px] font-medium flex-wrap" style={{ color: "rgba(255,255,255,.7)" }}>
              {yearOf(item.releaseDate) && (
                <span className="font-bold" style={{ color: "#9D4EDD" }}>
                  {yearOf(item.releaseDate)}
                </span>
              )}
              {item.genres?.slice(0, 3).map((g, idx) => (
                <span key={g.id || g.name}>
                  {idx > 0 && <span style={{ color: "rgba(255,255,255,.3)", marginRight: 12 }}>•</span>}
                  {g.name}
                </span>
              ))}
            </div>

            <p
              className="m-0 mb-8 max-w-[560px] text-[15px] leading-[1.7] line-clamp-3"
              style={{ color: "#CBD5E0" }}
            >
              {item.overview ||
                "Nikmati film pilihan terbaik dengan kualitas premium dan subtitle lengkap. Tonton sekarang di SkyyStream."}
            </p>

            <div className="flex items-center gap-4 flex-wrap">
              <Link
                href={`/tonton/${item.slug}${item.isSeries ? "?type=tv" : ""}`}
                className="group relative overflow-hidden flex items-center gap-3 px-8 py-4 rounded-2xl text-[15px] font-bold text-white transition-all duration-300 hover:scale-105 active:scale-[.98]"
                style={{
                  background: "linear-gradient(135deg,#7B2CBF 0%,#9D4EDD 100%)",
                  boxShadow:
                    "0 12px 32px rgba(123,44,191,.5), inset 0 0 0 1px rgba(255,255,255,.1)",
                }}
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
                <Play className="w-5 h-5 relative z-10" fill="white" />
                <span className="relative z-10">Tonton Sekarang</span>
              </Link>
              <Link
                href={`/film/${item.slug}${item.isSeries ? "?type=tv" : ""}`}
                className="flex items-center gap-3 px-8 py-4 rounded-2xl text-[15px] font-semibold text-white transition-all duration-300 hover:scale-105"
                style={{
                  border: "1px solid rgba(255,255,255,.2)",
                  background: "rgba(255,255,255,.05)",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                }}
              >
                <Info className="w-[18px] h-[18px]" />
                <span>Info Lengkap</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {items.length > 1 && (
        <div className="absolute left-0 right-0 bottom-12 flex justify-center gap-2">
          {items.map((it, i) => {
            const active = i === index % items.length;
            return (
              <button
                key={it.slug || i}
                onClick={() => setIndex(i)}
                aria-label={`Slide ${i + 1}`}
                className="h-2 rounded-full transition-all duration-300"
                style={{
                  width: active ? 32 : 8,
                  background: active
                    ? "linear-gradient(90deg,#7B2CBF 0%,#9D4EDD 100%)"
                    : "rgba(255,255,255,.3)",
                }}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
