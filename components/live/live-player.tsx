"use client";

import { useEffect, useState } from "react";
import type { Channel, StreamSourceResponse } from "@/lib/live/types";
import { VideoPlayer } from "@/components/player/video-player";
import { IconRefresh } from "@/components/icons";

export function LivePlayer({ channel }: { channel: Channel }) {
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stream, setStream] = useState<StreamSourceResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setIndex(0);
    setStream(null);
    setError("");
  }, [channel.id]);

  useEffect(() => {
    let cancelled = false;
    setStream(null);
    setError("");

    fetch(`/api/source?c=${encodeURIComponent(channel.id)}&s=${index}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        return (await res.json()) as StreamSourceResponse;
      })
      .then((data) => {
        if (!cancelled) setStream(data);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message || "Gagal menyiapkan sumber stream.");
      });

    return () => {
      cancelled = true;
    };
  }, [channel.id, index, attempt]);

  const retry = () => {
    if (index + 1 < channel.sources.length) setIndex(index + 1);
    else setAttempt((a) => a + 1);
  };

  const source = channel.sources[index];

  if (error) {
    return (
      <div className="relative w-full aspect-video rounded-xl overflow-hidden flex flex-col items-center justify-center gap-4 px-6 text-center" style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.08)" }}>
        <p className="font-display text-lg font-semibold">Stream tidak tersedia</p>
        <p className="text-sm max-w-sm" style={{ color: "#A0AEC0" }}>
          {error}
        </p>
        <button
          onClick={retry}
          className="flex items-center gap-2 h-11 px-5 rounded-xl text-sm font-semibold"
          style={{ background: "#7B2CBF" }}
        >
          <IconRefresh className="w-4 h-4" /> Coba sumber lain
        </button>
      </div>
    );
  }

  if (!stream) {
    return (
      <div className="relative w-full aspect-video rounded-xl overflow-hidden flex flex-col items-center justify-center gap-4" style={{ background: "#10131F" }}>
        <div className="w-10 h-10 rounded-full border-2 border-white/15 border-t-[#9D4EDD] animate-spin" />
        <p className="text-sm font-semibold" style={{ color: "#A0AEC0" }}>
          Menyiapkan {source?.type === "dash" ? "DASH / DRM" : "siaran"}…
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-video rounded-xl overflow-hidden" style={{ background: "#10131F" }}>
      <VideoPlayer
        embedded
        kind={stream.type === "dash" ? "dash" : "hls"}
        src={stream.proxyUrl}
        dash={
          stream.type === "dash"
            ? {
                proxyPrefix: stream.proxyPrefix ?? "",
                originalUrl: stream.originalUrl,
                pssh: stream.pssh,
                clearKeys: stream.clearKeys,
                drmType: stream.drmType,
                licenseUrl: stream.licenseUrl,
              }
            : undefined
        }
        title={channel.name}
        meta={`${channel.category} · ${channel.group}`}
        live
        serverLabel={`${channel.sources.length > 1 ? `Sumber ${index + 1}/${channel.sources.length}` : "LIVE"}`}
        onRetry={retry}
      />
    </div>
  );
}
