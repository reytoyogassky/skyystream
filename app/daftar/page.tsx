"use client";

import Link from "next/link";
import { useState } from "react";
import { SiteChrome } from "@/components/site-chrome";
import { PosterImage } from "@/components/media-card";
import { useLibrary } from "@/components/library-provider";
import { IconBookmark, IconTv } from "@/components/icons";

type Tab = "ingin" | "sedang" | "selesai" | "channel";

const TABS: { key: Tab; label: string }[] = [
  { key: "ingin", label: "Ingin ditonton" },
  { key: "sedang", label: "Sedang ditonton" },
  { key: "selesai", label: "Selesai" },
  { key: "channel", label: "Channel favorit" },
];

export default function ListPage() {
  const { list, history, ready, toggleList } = useLibrary();
  const [tab, setTab] = useState<Tab>("ingin");

  const items = tab === "sedang" ? history : tab === "ingin" ? list : [];

  return (
    <SiteChrome>
      <div className="px-4 lg:px-12 pt-7">
        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-4">Daftar Saya</h1>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-6">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className="shrink-0 h-10 px-4 rounded-full text-[13.5px] font-semibold"
              style={{
                background: tab === t.key ? "#7B2CBF" : "#171B2A",
                border: "1px solid rgba(255,255,255,.1)",
                color: tab === t.key ? "#fff" : "#A0AEC0",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {!ready ? (
          <GridSkeleton />
        ) : tab === "channel" ? (
          <Empty icon="tv" title="Belum ada channel favorit" text="Tandai channel TV Live favoritmu agar muncul di sini." />
        ) : tab === "selesai" ? (
          <Empty icon="bookmark" title="Belum ada judul selesai" text="Judul yang selesai kamu tonton akan tercatat di sini." />
        ) : items.length === 0 ? (
          <Empty
            icon="bookmark"
            title={tab === "ingin" ? "Daftar masih kosong" : "Belum ada riwayat"}
            text={
              tab === "ingin"
                ? "Tambahkan film atau series ke Daftar Saya untuk ditonton nanti."
                : "Mulai menonton dan riwayatmu akan muncul di sini."
            }
          />
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-6">
            {items.map((item) => {
              const progress =
                "progress" in item && typeof item.progress === "number" ? item.progress : null;
              return (
                <div key={item.slug} className="group relative">
                  <Link href={`/film/${item.slug}${item.isSeries ? "?type=tv" : ""}`} className="block">
                    <div className="relative overflow-hidden rounded-xl aspect-[2/3]" style={{ background: "#171B2A" }}>
                      <PosterImage
                        src={item.posterPath}
                        alt={item.title}
                        className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#05070F]/90 via-transparent to-transparent" />
                      {progress !== null && (
                        <div className="absolute inset-x-0 bottom-0 h-1" style={{ background: "rgba(255,255,255,.15)" }}>
                          <div className="h-full" style={{ width: `${Math.min(100, progress)}%`, background: "#9D4EDD" }} />
                        </div>
                      )}
                    </div>
                    <p className="text-[13px] font-semibold leading-tight line-clamp-2 mt-2">{item.title}</p>
                  </Link>
                  {tab === "ingin" && (
                    <button
                      onClick={() => toggleList(item)}
                      aria-label="Hapus dari daftar"
                      className="absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                      style={{ background: "rgba(5,7,15,.75)", border: "1px solid rgba(255,255,255,.2)" }}
                    >
                      <IconBookmark className="w-4 h-4" style={{ color: "#C9A0FF" }} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SiteChrome>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-4 gap-y-6">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[2/3] rounded-xl" />
          <div className="skeleton h-3 w-4/5 mt-2 rounded" />
        </div>
      ))}
    </div>
  );
}

function Empty({ icon, title, text }: { icon: "bookmark" | "tv"; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: "rgba(123,44,191,.15)" }}>
        {icon === "tv" ? <IconTv className="w-7 h-7" style={{ color: "#9D4EDD" }} /> : <IconBookmark className="w-7 h-7" style={{ color: "#9D4EDD" }} />}
      </div>
      <p className="font-display text-lg font-semibold mb-1">{title}</p>
      <p className="text-sm max-w-sm" style={{ color: "#A0AEC0" }}>{text}</p>
      <Link href={icon === "tv" ? "/tv" : "/jelajahi"} className="btn-purple mt-6 h-11 px-6 rounded-xl text-sm font-bold inline-flex items-center">
        {icon === "tv" ? "Lihat TV Live" : "Jelajahi katalog"}
      </Link>
    </div>
  );
}
