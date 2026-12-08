"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchStats } from "@/lib/app/api";
import type { StatsResponse } from "@/lib/app/types";
import { SiteChrome } from "@/components/site-chrome";

const COLORS = ["#7B2CBF", "#9D4EDD", "#5B2A86", "#6D28D9", "#8B5CF6", "#A855F7"];

export default function NetworkPage() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchStats()
      .then((s) => alive && setStats(s))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const countries = stats?.countries ?? [];

  return (
    <SiteChrome>
      <div className="px-4 lg:px-12 pt-7">
        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-1">Network</h1>
        <p className="text-sm mb-6" style={{ color: "#A0AEC0" }}>
          Pilih network untuk melihat semua judulnya.
        </p>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl skeleton" />
            ))}
          </div>
        ) : countries.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-semibold mb-1">Belum ada data network</p>
            <p className="text-sm" style={{ color: "#A0AEC0" }}>
              Katalog belum termuat. Coba muat ulang halaman ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {countries.map((c, i) => (
              <Link
                key={c.code}
                href={`/jelajahi?country=${encodeURIComponent(c.code)}`}
                className="flex items-center gap-3.5 p-5 rounded-2xl transition hover:-translate-y-0.5"
                style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}
              >
                <span
                  className="w-12 h-12 rounded-full flex items-center justify-center font-display font-bold text-lg shrink-0"
                  style={{ background: COLORS[i % COLORS.length], boxShadow: "0 0 18px rgba(123,44,191,.35)" }}
                >
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-[15px] leading-tight truncate">{c.name}</span>
                  <span className="block text-[13px] mt-0.5" style={{ color: "#A0AEC0" }}>
                    {c.count.toLocaleString("id-ID")} judul
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}

        {stats && stats.genres.length > 0 && (
          <div className="mt-10">
            <h2 className="font-display text-xl font-semibold mb-4">Jelajahi genre</h2>
            <div className="flex flex-wrap gap-2">
              {stats.genres.map((g) => (
                <Link
                  key={g.slug || g.name}
                  href={`/jelajahi?genre=${encodeURIComponent(g.name)}`}
                  className="px-4 h-10 flex items-center rounded-full text-[13.5px] font-semibold"
                  style={{ background: "#171B2A", border: "1px solid rgba(255,255,255,.1)", color: "#CBD5E0" }}
                >
                  {g.name}
                  <span className="ml-2 text-[11px]" style={{ color: "#718096" }}>{g.count}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </SiteChrome>
  );
}
