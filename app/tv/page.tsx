"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChannelsPayload } from "@/lib/live/types";
import { SiteChrome } from "@/components/site-chrome";
import { LivePlayer } from "@/components/live/live-player";
import { IconSearch, IconRefresh } from "@/components/icons";

export default function TvPage() {
  const [data, setData] = useState<ChannelsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState("Semua");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");

  const load = (refresh = false) => {
    setLoading(true);
    setError(false);
    fetch(`/api/channels${refresh ? "?refresh=1" : ""}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("gagal");
        return (await res.json()) as ChannelsPayload;
      })
      .then((payload) => {
        setData(payload);
        setSelectedId((prev) =>
          prev && payload.channels.some((c) => c.id === prev)
            ? prev
            : payload.channels[0]?.id || "",
        );
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const categories = useMemo(() => ["Semua", ...(data?.categories?.map((c) => c.name) ?? [])], [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.channels.filter((c) => {
      if (category !== "Semua" && c.category !== category) return false;
      if (q && !`${c.name} ${c.group} ${c.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, category, query]);

  const selected = data?.channels.find((c) => c.id === selectedId) ?? filtered[0];

  const number = (id: string) => {
    const idx = data?.channels.findIndex((c) => c.id === id) ?? -1;
    return idx >= 0 ? idx + 1 : 1;
  };

  return (
    <SiteChrome>
      <div className="px-4 lg:px-12 pt-6">
        <div className="flex items-center gap-3 mb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">TV Live</h1>
          <span className="flex items-center gap-2 px-3 h-7 rounded-full text-[12px] font-bold" style={{ background: "rgba(255,92,122,.14)", border: "1px solid rgba(255,92,122,.3)", color: "#FF5C7A" }}>
            <span className="live-dot" /> LIVE
          </span>
          <button
            onClick={() => load(true)}
            className="ml-auto flex items-center gap-2 h-9 px-3.5 rounded-full text-[13px] font-semibold"
            style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", color: "#A0AEC0" }}
          >
            <IconRefresh className="w-4 h-4" /> Muat ulang
          </button>
        </div>

        {error ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <p className="font-semibold mb-2">Gagal memuat channel</p>
            <p className="text-sm mb-5" style={{ color: "#A0AEC0" }}>
              Playlist TV mungkin sedang tidak tersedia.
            </p>
            <button onClick={() => load(true)} className="btn-purple h-11 px-6 rounded-xl text-sm font-bold">
              Coba lagi
            </button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Sidebar */}
            <aside className="lg:w-[340px] shrink-0 order-2 lg:order-1">
              <div
                className="flex items-center gap-3 h-11 px-4 rounded-full mb-3"
                style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}
              >
                <IconSearch className="w-4 h-4 shrink-0" style={{ color: "#A0AEC0" }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari channel"
                  className="bg-transparent outline-none text-sm flex-1 min-w-0 text-white placeholder:text-[#718096]"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className="shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold"
                    style={{
                      background: category === c ? "#7B2CBF" : "#171B2A",
                      border: "1px solid rgba(255,255,255,.1)",
                      color: category === c ? "#fff" : "#A0AEC0",
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="lg:max-h-[580px] lg:overflow-y-auto -mx-4 lg:mx-0">
                {loading
                  ? Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-3 px-4 lg:px-0 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,.08)" }}>
                        <div className="skeleton w-11 h-11 rounded-xl shrink-0" />
                        <div className="flex-1">
                          <div className="skeleton h-3.5 w-2/3 rounded" />
                          <div className="skeleton h-2.5 w-1/3 mt-2 rounded" />
                        </div>
                      </div>
                    ))
                  : filtered.map((ch) => {
                      const active = selected?.id === ch.id;
                      return (
                        <button
                          key={ch.id}
                          onClick={() => setSelectedId(ch.id)}
                          className="w-full flex items-center gap-3 px-4 lg:px-2 py-3 text-left transition"
                          style={{
                            borderBottom: "1px solid rgba(255,255,255,.08)",
                            background: active ? "rgba(123,44,191,.14)" : "transparent",
                          }}
                        >
                          <span
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                            style={{
                              background: active ? "#7B2CBF" : "#171B2A",
                              border: "1px solid rgba(255,255,255,.08)",
                            }}
                          >
                            {number(ch.id)}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-[14.5px] font-semibold truncate">{ch.name}</span>
                            <span className="block text-[12px] truncate" style={{ color: "#718096" }}>
                              {ch.category} · {ch.group || "Langsung"}
                            </span>
                          </span>
                          <span className="live-dot" />
                        </button>
                      );
                    })}
                {!loading && filtered.length === 0 && (
                  <p className="py-10 text-center text-sm" style={{ color: "#718096" }}>
                    Channel tidak ditemukan.
                  </p>
                )}
              </div>
            </aside>

            {/* Main */}
            <div className="flex-1 min-w-0 order-1 lg:order-2">
              {selected ? (
                <>
                  <LivePlayer channel={selected} />
                  <div className="flex items-center gap-3 mt-4">
                    <span className="live-dot" />
                    <h2 className="font-display text-xl font-bold truncate">{selected.name}</h2>
                    <span className="text-sm" style={{ color: "#A0AEC0" }}>
                      {selected.category}
                    </span>
                  </div>
                  <p className="text-sm mt-1" style={{ color: "#A0AEC0" }}>
                    Sedang tayang langsung · {selected.sources.length} sumber tersedia
                  </p>

                  <h3 className="font-display text-lg font-semibold mt-6 mb-1">Sumber siaran</h3>
                  <div>
                    {selected.sources.map((s) => (
                      <div
                        key={s.index}
                        className="flex items-center gap-3 py-3"
                        style={{ borderBottom: "1px solid rgba(255,255,255,.08)" }}
                      >
                        <span className="text-[12px] font-bold px-2 py-1 rounded-md" style={{ background: s.drm ? "rgba(255,92,122,.15)" : "rgba(123,44,191,.2)", color: s.drm ? "#FFA3B5" : "#C9A0FF" }}>
                          {s.type.toUpperCase()}
                        </span>
                        <span className="flex-1 text-[14px] font-medium truncate">{s.label || `Sumber ${s.index + 1}`}</span>
                        <span className="text-[12px]" style={{ color: "#718096" }}>{s.host}</span>
                        {s.drm && <span className="text-[11px] font-bold" style={{ color: "#FF5C7A" }}>DRM</span>}
                      </div>
                    ))}
                  </div>

                  <h3 className="font-display text-lg font-semibold mt-6 mb-1">Panduan acara</h3>
                  <div className="rounded-xl px-4 py-5 text-sm" style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.08)", color: "#718096" }}>
                    Jadwal acara belum tersedia untuk channel ini.
                  </div>
                </>
              ) : (
                <div className="aspect-video rounded-xl flex items-center justify-center" style={{ background: "#10131F" }}>
                  <p className="text-sm" style={{ color: "#718096" }}>Pilih channel untuk mulai menonton.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </SiteChrome>
  );
}
