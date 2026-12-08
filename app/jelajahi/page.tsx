"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { browseCatalog } from "@/lib/app/api";
import type { MediaItem } from "@/lib/app/types";
import { MediaGrid } from "@/components/media-card";
import { SiteChrome } from "@/components/site-chrome";

const GENRES = [
  "Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary",
  "Drama", "Family", "Fantasy", "History", "Horror", "Mystery",
  "Romance", "Science Fiction", "Thriller", "War",
];

const TYPES: { key: "all" | "movie" | "tv"; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "movie", label: "Film" },
  { key: "tv", label: "Series" },
];

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <SiteChrome>
          <div className="px-4 lg:px-12 pt-7">
            <div className="skeleton h-9 w-40 rounded-lg mb-3" />
            <div className="skeleton h-4 w-72 rounded mb-6" />
            <GridSkeleton />
          </div>
        </SiteChrome>
      }
    >
      <ExploreView />
    </Suspense>
  );
}

function ExploreView() {
  const params = useSearchParams();
  const initialType = (params.get("type") as "movie" | "tv" | "all") || "all";

  const [type, setType] = useState<"movie" | "tv" | "all">(initialType);
  const [genre, setGenre] = useState<string>(params.get("genre") || "");
  const [country, setCountry] = useState<string>(params.get("country") || "");
  const [sort, setSort] = useState<"popular" | "latest">("popular");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (pageNum: number, reset: boolean) => {
      if (reset) setLoading(true);
      else setLoadingMore(true);
      try {
        const res = await browseCatalog({
          sort,
          page: pageNum,
          limit: 30,
          type,
          genre: genre || undefined,
          country: country || undefined,
        });
        setTotalPages(res.pagination.totalPages);
        setItems((prev) => {
          const next = reset ? res.data : [...prev, ...res.data];
          const seen = new Set<string>();
          return next.filter((i) => {
            if (seen.has(i.slug)) return false;
            seen.add(i.slug);
            return true;
          });
        });
      } catch {
        if (reset) setItems([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [sort, type, genre, country],
  );

  useEffect(() => {
    setPage(1);
    load(1, true);
  }, [load]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading && !loadingMore && page < totalPages) {
          const next = page + 1;
          setPage(next);
          load(next, false);
        }
      },
      { rootMargin: "600px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [page, totalPages, loading, loadingMore, load]);

  return (
    <SiteChrome>
      <div className="px-4 lg:px-12 pt-7">
        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-1">Jelajahi</h1>
        <p className="text-sm mb-5" style={{ color: "#A0AEC0" }}>
          Temukan film dan series favoritmu dari seluruh dunia.
        </p>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-3">
          {TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setType(t.key)}
              className="chip shrink-0"
              style={{ height: 40, padding: "0 18px", borderRadius: 999, fontWeight: 600, fontSize: 14, background: type === t.key ? "#7B2CBF" : "#171B2A", border: "1px solid rgba(255,255,255,.1)" }}
            >
              {t.label}
            </button>
          ))}
          <div className="w-px shrink-0 mx-1" style={{ background: "rgba(255,255,255,.12)" }} />
          <button
            onClick={() => setSort(sort === "popular" ? "latest" : "popular")}
            className="chip shrink-0 flex items-center gap-2"
            style={{ height: 40, padding: "0 18px", borderRadius: 999, fontWeight: 600, fontSize: 14 }}
          >
            <span style={{ color: "#C9A0FF" }}>⇅</span>
            {sort === "popular" ? "Terpopuler" : "Terbaru"}
          </button>
        </div>

        {country && (
          <div className="flex items-center gap-2 mb-4">
            <span className="text-[13px] font-semibold px-3 h-8 flex items-center rounded-full" style={{ background: "rgba(123,44,191,.2)", border: "1px solid rgba(157,78,221,.35)", color: "#C9A0FF" }}>
              Negara: {country}
            </span>
            <button onClick={() => setCountry("")} className="text-[13px] font-semibold" style={{ color: "#A0AEC0" }}>
              Hapus
            </button>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-6">
          <button
            onClick={() => setGenre("")}
            className="shrink-0 rounded-full text-[13px] font-semibold"
            style={{ height: 34, padding: "0 14px", background: !genre ? "#7B2CBF" : "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)" }}
          >
            Semua Genre
          </button>
          {GENRES.map((g) => (
            <button
              key={g}
              onClick={() => setGenre(genre === g ? "" : g)}
              className="shrink-0 rounded-full text-[13px] font-semibold"
              style={{ height: 34, padding: "0 14px", background: genre === g ? "#7B2CBF" : "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", color: genre === g ? "#fff" : "#A0AEC0" }}
            >
              {g}
            </button>
          ))}
        </div>

        {loading ? (
          <GridSkeleton />
        ) : items.length === 0 ? (
          <EmptyState />
        ) : (
          <MediaGrid items={items} />
        )}

        <div ref={sentinel} className="h-10" />
        {loadingMore && <GridSkeleton count={6} />}
      </div>
    </SiteChrome>
  );
}

function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[2/3] rounded-xl" />
          <div className="skeleton h-3 w-4/5 mt-2 rounded" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: "rgba(123,44,191,.15)" }}>
        <span className="text-2xl">🎬</span>
      </div>
      <p className="font-semibold mb-1">Tidak ada hasil</p>
      <p className="text-sm" style={{ color: "#A0AEC0" }}>Coba ubah filter atau genre.</p>
    </div>
  );
}
