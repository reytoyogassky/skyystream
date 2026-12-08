"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { browseCatalog, searchCatalog } from "@/lib/app/api";
import type { MediaItem } from "@/lib/app/types";
import type { ChannelsPayload } from "@/lib/live/types";
import { SiteChrome } from "@/components/site-chrome";
import { MediaCard } from "@/components/media-card";
import { IconSearch, IconClose } from "@/components/icons";

type Filter = "all" | "movie" | "tv" | "live";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "movie", label: "Film" },
  { key: "tv", label: "Series" },
  { key: "live", label: "TV Live" },
];

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <SiteChrome>
          <div className="px-4 lg:px-12 pt-7">
            <div className="skeleton h-12 w-full max-w-xl rounded-full mb-5" />
            <div className="skeleton h-8 w-40 rounded" />
          </div>
        </SiteChrome>
      }
    >
      <SearchView />
    </Suspense>
  );
}

function SearchView() {
  const params = useSearchParams();
  const initial = params.get("q") || "";

  const [query, setQuery] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [results, setResults] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<MediaItem[]>([]);
  const [channels, setChannels] = useState<ChannelsPayload["channels"]>([]);

  useEffect(() => {
    setQuery(params.get("q") || "");
  }, [params]);

  useEffect(() => {
    browseCatalog({ sort: "popular", limit: 12 })
      .then((r) => setSuggestions(r.data))
      .catch(() => {});
    fetch("/api/channels", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ChannelsPayload | null) => d && setChannels(d.channels))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      searchCatalog(q)
        .then((r) => setResults(r.data || []))
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const matchedChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return channels.filter((c) =>
      `${c.name} ${c.category} ${c.group}`.toLowerCase().includes(q),
    );
  }, [channels, query]);

  const movies = results.filter((r) => !r.isSeries && !r.slug?.startsWith("tv-"));
  const series = results.filter((r) => r.isSeries || r.slug?.startsWith("tv-"));
  const showMovies = filter === "all" || filter === "movie";
  const showSeries = filter === "all" || filter === "tv";
  const showLive = filter === "all" || filter === "live";

  const hasQuery = query.trim().length > 0;
  const totalMedia = (showMovies ? movies.length : 0) + (showSeries ? series.length : 0);

  return (
    <SiteChrome>
      <div className="px-4 lg:px-12 pt-6">
        <div
          className="flex items-center gap-3 h-12 px-4 rounded-full max-w-[720px]"
          style={{ background: "#10131F", border: "2px solid #9D4EDD", boxShadow: "0 0 0 4px rgba(123,44,191,.12)" }}
        >
          <IconSearch className="w-5 h-5 shrink-0" style={{ color: "#C9A0FF" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari film, series, channel…"
            autoFocus
            className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-white placeholder:text-[#718096]"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Hapus pencarian" className="w-8 h-8 rounded-full flex items-center justify-center shrink-0">
              <IconClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mt-4 mb-6">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className="shrink-0 h-10 px-4 rounded-full text-[13.5px] font-semibold"
              style={{
                background: filter === f.key ? "#7B2CBF" : "#171B2A",
                border: "1px solid rgba(255,255,255,.1)",
                color: filter === f.key ? "#fff" : "#A0AEC0",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {!hasQuery ? (
          <div>
            <h2 className="font-display text-xl font-semibold mb-4">Sedang populer</h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-6">
              {suggestions.map((item, i) => (
                <MediaCard key={`${item.slug}-${i}`} item={item} />
              ))}
            </div>
            {channels.length > 0 && (
              <>
                <h2 className="font-display text-xl font-semibold mt-9 mb-3">Channel TV Live</h2>
                <div className="grid sm:grid-cols-2 gap-x-6">
                  {channels.slice(0, 6).map((c, i) => (
                    <ChannelRow key={c.id} name={c.name} sub={`${c.category} · ${c.group || "Langsung"}`} index={i + 1} />
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {showLive && matchedChannels.length > 0 && (
              <section className="mb-8">
                <h2 className="font-display text-xl font-semibold mb-1">
                  TV Live <span className="text-sm font-normal" style={{ color: "#A0AEC0" }}>{matchedChannels.length} channel</span>
                </h2>
                <div className="grid sm:grid-cols-2 gap-x-6">
                  {matchedChannels.slice(0, 8).map((c, i) => (
                    <ChannelRow key={c.id} name={c.name} sub={`${c.category} · ${c.group || "Langsung"}`} index={i + 1} />
                  ))}
                </div>
              </section>
            )}

            {loading ? (
              <div className="flex items-center gap-3 py-16 justify-center">
                <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#9D4EDD] animate-spin" />
                <span className="text-sm" style={{ color: "#A0AEC0" }}>Mencari…</span>
              </div>
            ) : totalMedia === 0 && (!showLive || matchedChannels.length === 0) ? (
              <div className="py-20 text-center">
                <p className="font-display text-lg font-semibold mb-1">Tidak ada hasil untuk “{query}”</p>
                <p className="text-sm" style={{ color: "#A0AEC0" }}>Coba kata kunci lain atau periksa ejaan.</p>
              </div>
            ) : (
              <>
                {filter === "all" || filter === "movie" ? (
                  movies.length > 0 && (
                    <ResultSection title="Film" count={movies.length} items={movies} />
                  )
                ) : null}
                {filter === "all" || filter === "tv" ? (
                  series.length > 0 && (
                    <ResultSection title="Series" count={series.length} items={series} className="mt-9" />
                  )
                ) : null}
              </>
            )}
          </>
        )}
      </div>
    </SiteChrome>
  );
}

function ResultSection({
  title,
  count,
  items,
  className = "",
}: {
  title: string;
  count: number;
  items: MediaItem[];
  className?: string;
}) {
  return (
    <section className={className}>
      <h2 className="font-display text-xl font-semibold mb-1">
        {title}{" "}
        <span className="text-sm font-normal" style={{ color: "#A0AEC0" }}>{count} hasil</span>
      </h2>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-6 mt-3">
        {items.map((item, i) => (
          <MediaCard key={`${item.slug}-${i}`} item={item} />
        ))}
      </div>
    </section>
  );
}

function ChannelRow({ name, sub, index }: { name: string; sub: string; index: number }) {
  return (
    <div className="flex items-center gap-3 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,.1)" }}>
      <span className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0" style={{ background: "#171B2A" }}>
        {index}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-semibold truncate">{name}</span>
        <span className="block text-[12.5px] truncate" style={{ color: "#A0AEC0" }}>{sub}</span>
      </span>
      <span className="live-dot" />
    </div>
  );
}
