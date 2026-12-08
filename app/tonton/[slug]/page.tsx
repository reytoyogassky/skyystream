"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { fetchDetail, fetchEpisodes, prefetchStream, streamUrl } from "@/lib/app/api";
import type { DetailResponse, Season, StreamResponse } from "@/lib/app/types";
import { useLibrary } from "@/components/library-provider";
import { VideoPlayer } from "@/components/player/video-player";
import { Logo } from "@/components/logo";

interface EpisodeRef {
  id: string;
  number: number;
  name: string;
}

function findEpisodes(seasons: Season[]): EpisodeRef[] {
  return seasons.flatMap((s) =>
    s.episodes.map((e) => ({ id: e.id, number: e.episodeNumber, name: e.name })),
  );
}

function WatchView() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const slug = params.slug;
  const isTv = search.get("type") === "tv";
  const episodeId = search.get("episodeId") || undefined;
  const { pushHistory } = useLibrary();

  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [stream, setStream] = useState<StreamResponse | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const pushedRef = useRef(false);

  // metadata
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const d = await fetchDetail(slug);
        if (alive) setDetail(d);
      } catch {
        /* ignore */
      }
      if (isTv) {
        try {
          const e = await fetchEpisodes(slug);
          if (alive) setSeasons(e.seasons || []);
        } catch {
          /* ignore */
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, isTv]);

  // stream
  useEffect(() => {
    let cancelled = false;
    setPhase("loading");
    setErrorMsg("");
    setStream(null);

    const url = streamUrl(slug, isTv, episodeId);
    prefetchStream(slug, isTv, episodeId);

    (async () => {
      const start = Date.now();
      const MAX = 90_000;
      let attempt = 0;
      while (!cancelled && Date.now() - start < MAX) {
        attempt += 1;
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            await new Promise((r) => setTimeout(r, 1600));
            continue;
          }
          const data = (await res.json()) as StreamResponse;
          if (!res.ok || !data.streamUrl) {
            if (data.error) throw new Error(data.error);
            await new Promise((r) => setTimeout(r, 1600));
            continue;
          }
          if (cancelled) return;
          setStream(data);
          setPhase("ready");
          return;
        } catch (err) {
          if (cancelled) return;
          const msg = (err as Error).message || "";
          if (attempt < 3 || /fetch|network|timeout/i.test(msg)) {
            await new Promise((r) => setTimeout(r, 1600));
            continue;
          }
          setErrorMsg(msg || "Gagal memuat stream.");
          setPhase("error");
          return;
        }
      }
      if (!cancelled) {
        setErrorMsg("Stream timeout. Coba lagi beberapa saat.");
        setPhase("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, isTv, episodeId, retryKey]);

  const movie = detail?.movie;
  const title = movie?.title || stream?.title || slug;
  const episodes = useMemo(() => findEpisodes(seasons), [seasons]);
  const currentIndex = episodes.findIndex((e) => e.id === episodeId);
  const current = currentIndex >= 0 ? episodes[currentIndex] : undefined;
  const next = currentIndex >= 0 ? episodes[currentIndex + 1] : undefined;

  const meta = isTv
    ? current
      ? `E${String(current.number).padStart(2, "0")}${current.name ? ` · ${current.name}` : ""}`
      : "Series"
    : [movie?.releaseDate?.slice(0, 4), movie?.quality, movie?.runtime ? `${movie.runtime} menit` : ""]
        .filter(Boolean)
        .join(" · ");

  useEffect(() => {
    if (phase === "ready" && movie && !pushedRef.current) {
      pushedRef.current = true;
      pushHistory({
        slug: movie.slug,
        title: movie.title,
        posterPath: movie.posterPath,
        isSeries: isTv,
        source: detail?._source,
      });
    }
  }, [phase, movie, isTv, detail?._source, pushHistory]);

  const goBack = useCallback(() => {
    router.push(`/film/${slug}${isTv ? "?type=tv" : ""}`);
  }, [router, slug, isTv]);

  const goNext = useCallback(() => {
    if (next) {
      router.push(`/tonton/${slug}?type=tv&episodeId=${encodeURIComponent(next.id)}`);
    }
  }, [next, router, slug]);

  if (phase === "error") {
    return (
      <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 px-6 bg-[#05070F]">
        <Logo height={34} />
        <div className="text-center max-w-md">
          <p className="font-display text-xl font-bold mb-2">Stream tidak tersedia</p>
          <p className="text-sm" style={{ color: "#A0AEC0" }}>
            {errorMsg}
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={goBack} className="btn-ghost h-12 px-6 rounded-xl text-sm font-semibold">
            Kembali
          </button>
          <button
            onClick={() => setRetryKey((k) => k + 1)}
            className="h-12 px-6 rounded-xl text-sm font-bold"
            style={{ background: "linear-gradient(135deg,#7B2CBF,#9D4EDD)" }}
          >
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  if (phase === "loading" || !stream) {
    return (
      <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-7 px-6 bg-[#05070F]">
        <Logo height={34} />
        <div className="text-center">
          <p className="font-display text-lg font-semibold">{title}</p>
          {meta && <p className="text-sm mt-1" style={{ color: "#A0AEC0" }}>{meta}</p>}
        </div>
        <div className="w-64 sm:w-80">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,.1)" }}>
            <div
              className="h-full rounded-full"
              style={{ width: "40%", background: "linear-gradient(90deg,#7B2CBF,#9D4EDD)", animation: "shimmer 1.4s infinite linear" }}
            />
          </div>
          <p className="text-center text-[12.5px] mt-3" style={{ color: "#718096" }}>
            Menyiapkan stream, mohon tunggu…
          </p>
        </div>
      </div>
    );
  }

  const url = stream.streamUrl!;
  const isMp4 = /\.mp4($|\?)/i.test(url);

  return (
    <VideoPlayer
      kind={isMp4 ? "mp4" : "hls"}
      src={url}
      title={title}
      meta={meta}
      poster={movie?.backdropPath || movie?.posterPath}
      subtitles={stream.subtitles || []}
      onBack={goBack}
      onNext={next ? goNext : undefined}
      onRetry={() => setRetryKey((k) => k + 1)}
      onEnded={next ? goNext : undefined}
    />
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#05070F]">
          <div className="w-10 h-10 rounded-full border-2 border-white/15 border-t-[#9D4EDD] animate-spin" />
        </div>
      }
    >
      <WatchView />
    </Suspense>
  );
}
