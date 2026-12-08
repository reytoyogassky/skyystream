"use client";

import { useEffect, useState } from "react";
import { browseCatalog } from "@/lib/app/api";
import type { MediaItem } from "@/lib/app/types";
import { MediaCard, PosterImage } from "@/components/media-card";
import { Carousel, SectionHeader, SkeletonRow } from "@/components/section";
import { SiteChrome } from "@/components/site-chrome";
import { Hero } from "@/components/hero";

type Tab = "all" | "movie" | "tv";

export default function HomePage() {
  const [hero, setHero] = useState<MediaItem[]>([]);
  const [trending, setTrending] = useState<MediaItem[]>([]);
  const [latestMovies, setLatestMovies] = useState<MediaItem[]>([]);
  const [latestSeries, setLatestSeries] = useState<MediaItem[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [pop, latest, series] = await Promise.all([
          browseCatalog({ sort: "popular", limit: 18 }),
          browseCatalog({ sort: "latest", type: "movie", limit: 18 }),
          browseCatalog({ sort: "latest", type: "tv", limit: 18 }),
        ]);
        if (!alive) return;
        setHero(pop.data.slice(0, 5));
        setTrending(pop.data);
        setLatestMovies(latest.data);
        setLatestSeries(series.data);
      } catch {
        // diamkan, tampilkan kosong
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const filteredTrending =
    tab === "all"
      ? trending
      : trending.filter((i) => (tab === "movie" ? !i.isSeries : i.isSeries));

  return (
    <SiteChrome overlay>
      <Hero items={hero} loading={loading} />

      <div className="px-4 lg:px-12 pt-7 lg:pt-8">
        <div className="flex items-center gap-3 mb-3.5">
          <h2 className="font-display text-lg sm:text-xl md:text-2xl font-semibold flex-1 m-0">
            Lagi Tren Sekarang
          </h2>
          <div
            className="flex gap-1 p-1 rounded-full"
            style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}
          >
            {([
              ["all", "Semua"],
              ["movie", "Film"],
              ["tv", "Serial TV"],
            ] as [Tab, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className="px-4 h-[34px] rounded-full text-[13px] font-semibold transition"
                style={
                  tab === key
                    ? { background: "#7B2CBF", color: "#fff" }
                    : { color: "#A0AEC0" }
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <SkeletonRow />
        ) : (
          <Carousel>
            {filteredTrending.map((item, i) => (
              <div key={`${item.slug}-${i}`} className="w-[130px] sm:w-[150px] shrink-0" style={{ scrollSnapAlign: "start" }}>
                <MediaCard item={item} rank={i + 1} />
              </div>
            ))}
          </Carousel>
        )}
      </div>

      <div className="px-4 lg:px-12 pt-9">
        <SectionHeader title="Film Terbaru" action="Lihat semua" actionHref="/jelajahi?type=movie" />
        {loading ? (
          <SkeletonRow />
        ) : (
          <Carousel>
            {latestMovies.map((item, i) => (
              <div key={`${item.slug}-${i}`} className="w-[130px] sm:w-[150px] shrink-0" style={{ scrollSnapAlign: "start" }}>
                <MediaCard item={item} />
              </div>
            ))}
          </Carousel>
        )}
      </div>

      <div className="px-4 lg:px-12 pt-9">
        <SectionHeader title="Serial TV Terbaru" action="Lihat semua" actionHref="/jelajahi?type=tv" />
        {loading ? (
          <SkeletonRow />
        ) : (
          <Carousel>
            {latestSeries.map((item, i) => (
              <div key={`${item.slug}-${i}`} className="w-[130px] sm:w-[150px] shrink-0" style={{ scrollSnapAlign: "start" }}>
                <MediaCard item={item} />
              </div>
            ))}
          </Carousel>
        )}
      </div>
    </SiteChrome>
  );
}
