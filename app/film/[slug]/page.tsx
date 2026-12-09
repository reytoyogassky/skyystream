"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  Clock,
  Film,
  Play,
  Plus,
  Star,
  Tv,
  Users,
} from "lucide-react";
import { fetchDetail, fetchEpisodes } from "@/lib/app/api";
import type { DetailResponse, Season } from "@/lib/app/types";
import { yearOf } from "@/lib/app/types";
import { PosterImage } from "@/components/media-card";
import { SiteChrome } from "@/components/site-chrome";
import { useLibrary } from "@/components/library-provider";

const TMDB = "https://image.tmdb.org/t/p";

const LANG_NAMES: Record<string, string> = {
  en: "English",
  id: "Indonesia",
  ko: "Korea",
  ja: "Jepang",
  zh: "Mandarin",
  th: "Thailand",
  hi: "Hindi",
  fr: "Prancis",
  de: "Jerman",
  es: "Spanyol",
  pt: "Portugis",
  it: "Italia",
  tr: "Turki",
  ar: "Arab",
  ru: "Rusia",
  pl: "Polandia",
};

function img(path: string | null | undefined, size = "w780"): string {
  if (!path) return "";
  if (path.startsWith("http") || path.startsWith("/api/")) return path;
  if (path.startsWith("/")) return `${TMDB}/${size}${path}`;
  return path;
}

function fmtRuntime(minutes: number): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}j ${m}m` : `${m}m`;
}

function fmtMoney(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
}

function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, score * 10));
  return (
    <div
      className="grid place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(#22c55e ${pct}%, rgba(255,255,255,.16) 0)`,
        boxShadow: "0 6px 18px rgba(0,0,0,.55)",
      }}
    >
      <div
        className="grid place-items-center rounded-full font-bold"
        style={{
          width: size - 8,
          height: size - 8,
          background: "#0B0E18",
          fontSize: size * 0.26,
        }}
      >
        {score.toFixed(1)}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4">
      <span className="font-medium shrink-0" style={{ color: "rgba(255,255,255,.5)" }}>
        {label}
      </span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}

export default function DetailPage() {
  return (
    <Suspense fallback={<DetailFallback />}>
      <DetailView />
    </Suspense>
  );
}

function DetailFallback() {
  return (
    <SiteChrome overlay>
      <div className="px-4 lg:px-12 pt-[120px]">
        <div className="skeleton h-11 w-28 rounded-xl mb-8" />
        <div className="flex flex-col sm:flex-row gap-8">
          <div className="skeleton w-[200px] aspect-[2/3] rounded-2xl" />
          <div className="flex-1 space-y-3">
            <div className="skeleton h-7 w-32 rounded-full" />
            <div className="skeleton h-14 w-3/4 rounded-lg" />
            <div className="skeleton h-4 w-1/2 rounded" />
            <div className="skeleton h-4 w-full rounded" />
            <div className="skeleton h-14 w-56 rounded-2xl mt-4" />
          </div>
        </div>
      </div>
    </SiteChrome>
  );
}

function DetailView() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const slug = params.slug;
  const typeHint = search.get("type");
  const { inList, toggleList } = useLibrary();

  const [data, setData] = useState<DetailResponse | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [error, setError] = useState(false);
  const [activeSeason, setActiveSeason] = useState(0);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(false);
    setSeasons([]);
    setActiveSeason(0);
    (async () => {
      try {
        const d = await fetchDetail(slug);
        if (!alive) return;
        setData(d);
        const isSeries = d.movie?.isSeries || d.movie?.contentType === "tv" || typeHint === "tv";
        if (isSeries) {
          try {
            const e = await fetchEpisodes(slug);
            if (alive) setSeasons(e.seasons || []);
          } catch {
            /* ignore */
          }
        }
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, typeHint]);

  const movie = data?.movie;
  const isSeries = Boolean(
    movie?.isSeries || movie?.contentType === "tv" || typeHint === "tv"
  );

  const cast = useMemo(() => {
    if (data?.tmdb?.cast?.length) {
      return data.tmdb.cast.map((c) => ({
        id: String(c.id),
        name: c.name,
        character: c.character,
        profile: c.profile_path,
      }));
    }
    return (movie?.cast || []).map((c) => ({
      id: String(c.id),
      name: c.name,
      character: c.character,
      profile: c.profilePath,
    }));
  }, [data?.tmdb?.cast, movie?.cast]);

  const directors =
    data?.tmdb?.directors?.map((d) => d.name).join(", ") || movie?.director || "";

  const videos = useMemo(() => {
    const list = data?.tmdb?.videos?.length ? data.tmdb.videos : data?.videos || [];
    return list.filter((v) => v.site === "YouTube");
  }, [data]);

  const backdrops = data?.tmdb?.backdrops || [];
  const productionCompanies = data?.tmdb?.productionCompanies || [];
  const rating = data?.tmdb?.voteAverage || parseFloat(movie?.voteAverage || "0");
  const voteCount = data?.tmdb?.voteCount || 0;
  const certification = data?.certification || "";
  const runtime = fmtRuntime(movie?.runtime || 0);
  const logoPath = data?.tmdb?.logoPath || movie?.logoPath || null;
  const budget = data?.tmdb?.budget || 0;
  const revenue = data?.tmdb?.revenue || 0;
  const numberOfSeasons = data?.tmdb?.numberOfSeasons || movie?.numberOfSeasons || seasons.length;
  const numberOfEpisodes = data?.tmdb?.numberOfEpisodes || 0;

  const currentSeason = seasons[activeSeason];
  const firstEpisode = seasons[0]?.episodes?.[0];

  const watchHref = useMemo(() => {
    if (!movie) return "#";
    if (isSeries && firstEpisode) {
      return `/tonton/${slug}?type=tv&episodeId=${encodeURIComponent(firstEpisode.id)}`;
    }
    return `/tonton/${slug}${isSeries ? "?type=tv" : ""}`;
  }, [movie, isSeries, slug, firstEpisode]);

  const saved = inList(slug);

  if (error) {
    return (
      <SiteChrome>
        <div className="flex flex-col items-center justify-center py-32 px-6 text-center">
          <p className="font-display text-2xl font-bold mb-2">Tidak ditemukan</p>
          <p className="text-sm mb-6" style={{ color: "#A0AEC0" }}>
            Judul ini tidak tersedia atau gagal dimuat.
          </p>
          <Link href="/jelajahi" className="btn-purple">
            Kembali ke Jelajahi
          </Link>
        </div>
      </SiteChrome>
    );
  }

  return (
    <SiteChrome overlay>
      <div className="-mt-[76px] lg:-mt-[84px]">
        <section
          className="relative overflow-hidden"
          style={{ minHeight: "100dvh" }}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(135deg,#05070F 0%,#10131F 50%,#05070F 100%)",
            }}
          />
          {movie?.backdropPath && (
            <div className="absolute inset-0" style={{ animation: "heroFade .8s ease-in-out" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img(movie.backdropPath, "w1280")}
                alt=""
                className="w-full h-full object-cover"
                style={{ opacity: 0.5, objectPosition: "center 20%" }}
              />
            </div>
          )}
          <div
            className="absolute top-[-100px] right-[-80px] w-[500px] h-[500px] rounded-full"
            style={{
              filter: "blur(100px)",
              background:
                "radial-gradient(circle,rgba(157,78,221,.3),transparent 70%)",
              animation: "floatOrb 18s ease-in-out infinite",
            }}
          />
          <div
            className="absolute bottom-[-80px] left-[-60px] w-[400px] h-[400px] rounded-full"
            style={{
              filter: "blur(90px)",
              background:
                "radial-gradient(circle,rgba(123,44,191,.25),transparent 70%)",
              animation: "floatOrb 14s ease-in-out infinite reverse",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg,rgba(5,7,15,.92) 0%,rgba(5,7,15,.58) 25%,rgba(5,7,15,.12) 50%,transparent 70%),linear-gradient(0deg,rgba(5,7,15,.82) 0%,rgba(5,7,15,.24) 15%,transparent 40%)",
            }}
          />

          <div className="relative px-4 sm:px-6 lg:px-12 pt-[104px] lg:pt-[120px] pb-10 flex flex-col gap-8">
            <div style={{ animation: "fadeIn .4s ease both" }}>
              <Link
                href="/jelajahi"
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl text-[14px] font-semibold text-white transition-all duration-300 hover:scale-105"
                style={{
                  background: "rgba(255,255,255,.08)",
                  border: "1px solid rgba(255,255,255,.15)",
                  backdropFilter: "blur(10px)",
                  WebkitBackdropFilter: "blur(10px)",
                }}
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </Link>
            </div>

            {!data ? (
              <div className="flex flex-col sm:flex-row gap-8 sm:gap-10">
                <div className="skeleton w-[170px] sm:w-[200px] lg:w-[240px] aspect-[2/3] rounded-2xl" />
                <div className="flex-1 space-y-4 max-w-[640px]">
                  <div className="skeleton h-8 w-40 rounded-xl" />
                  <div className="skeleton h-14 w-3/4 rounded-lg" />
                  <div className="skeleton h-4 w-1/2 rounded" />
                  <div className="skeleton h-4 w-full rounded" />
                  <div className="skeleton h-4 w-2/3 rounded" />
                  <div className="skeleton h-14 w-52 rounded-2xl mt-3" />
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row gap-8 sm:gap-10 items-start sm:items-end">
                  <div
                    className="relative w-[170px] sm:w-[200px] lg:w-[240px] flex-none max-w-[240px] aspect-[2/3] rounded-2xl overflow-hidden"
                    style={{
                      background:
                        "linear-gradient(135deg,rgba(26,31,58,.8),rgba(13,17,40,.95))",
                      border: "1px solid rgba(255,255,255,.2)",
                      boxShadow:
                        "0 20px 60px -20px rgba(0,0,0,.8), 0 0 0 1px rgba(157,78,221,.2)",
                      animation: "fadeIn .5s ease .1s both",
                    }}
                  >
                    {movie?.posterPath ? (
                      <PosterImage
                        src={movie.posterPath}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-[#10131F] to-[#05070F]" />
                    )}
                    {rating > 0 && (
                      <div className="absolute bottom-4 right-4">
                        <ScoreRing score={rating} size={52} />
                      </div>
                    )}
                  </div>

                  <div
                    className="flex flex-col gap-5 pb-2 min-w-0"
                    style={{ animation: "fadeIn .5s ease .2s both" }}
                  >
                    <div className="flex gap-2.5 flex-wrap">
                      <span
                        className="px-4 py-2 rounded-xl text-[12px] font-bold tracking-wider text-white"
                        style={{
                          background:
                            "linear-gradient(135deg,#7B2CBF 0%,#9D4EDD 100%)",
                          boxShadow: "0 4px 16px rgba(123,44,191,.4)",
                        }}
                      >
                        {isSeries ? "TV SERIES" : "MOVIE"}
                      </span>
                      {movie?.genres?.slice(0, 3).map((g) => (
                        <Link
                          key={g.id || g.name}
                          href={`/jelajahi?genre=${encodeURIComponent(g.name)}`}
                          className="px-4 py-2 rounded-xl text-[12px] font-semibold transition-all duration-300 hover:scale-105"
                          style={{
                            background: "rgba(255,255,255,.1)",
                            border: "1px solid rgba(255,255,255,.2)",
                            color: "rgba(255,255,255,.9)",
                            backdropFilter: "blur(10px)",
                            WebkitBackdropFilter: "blur(10px)",
                          }}
                        >
                          {g.name}
                        </Link>
                      ))}
                    </div>

                    {logoPath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img(logoPath, "w500")}
                        alt={movie?.title || ""}
                        className="max-w-[240px] sm:max-w-[320px] h-auto"
                        style={{ filter: "drop-shadow(0 4px 20px rgba(0,0,0,.8))" }}
                      />
                    ) : (
                      <h1
                        className="font-display font-black m-0"
                        style={{
                          fontSize: "clamp(36px,5vw,64px)",
                          lineHeight: 0.95,
                          letterSpacing: "-0.03em",
                          textShadow: "0 4px 24px rgba(0,0,0,.45)",
                        }}
                      >
                        {movie?.title}
                      </h1>
                    )}

                    {data.tmdb?.tagline && (
                      <p
                        className="text-[15px] italic font-light -mt-2"
                        style={{ color: "rgba(255,255,255,.6)" }}
                      >
                        &ldquo;{data.tmdb.tagline}&rdquo;
                      </p>
                    )}

                    <div
                      className="flex items-center gap-4 text-[15px] flex-wrap"
                      style={{ color: "rgba(255,255,255,.7)" }}
                    >
                      {rating > 0 && (
                        <span className="flex items-center gap-1.5 font-bold" style={{ color: "#22c55e" }}>
                          <Star className="w-4 h-4" fill="#22c55e" />
                          {rating.toFixed(1).replace(".", ",")}
                          {voteCount > 0 && (
                            <span
                              className="font-normal text-[13px] ml-0.5"
                              style={{ color: "rgba(255,255,255,.4)" }}
                            >
                              ({voteCount.toLocaleString("id-ID")})
                            </span>
                          )}
                        </span>
                      )}
                      {yearOf(movie?.releaseDate) && (
                        <span className="font-semibold">{yearOf(movie?.releaseDate)}</span>
                      )}
                      {certification && (
                        <span
                          className="px-2.5 py-1 rounded-lg text-[12px] font-semibold"
                          style={{ border: "1px solid rgba(255,255,255,.3)" }}
                        >
                          {certification}
                        </span>
                      )}
                      {!isSeries && runtime && <span>{runtime}</span>}
                      {isSeries && (numberOfSeasons > 0 || numberOfEpisodes > 0) && (
                        <span className="flex items-center gap-1.5">
                          <Tv className="w-4 h-4" />
                          {numberOfSeasons > 0 &&
                            `${numberOfSeasons} Season${numberOfSeasons > 1 ? "s" : ""}`}
                          {numberOfEpisodes > 0 && ` · ${numberOfEpisodes} Ep`}
                        </span>
                      )}
                      {movie?.quality && (
                        <span
                          className="px-2.5 py-1 rounded-lg text-[12px] font-semibold"
                          style={{ border: "1px solid rgba(255,255,255,.3)" }}
                        >
                          {movie.quality}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 pt-2 flex-wrap">
                      <Link
                        href={watchHref}
                        className="group relative overflow-hidden flex items-center gap-3 px-8 py-4 rounded-2xl text-[16px] font-bold text-white transition-all duration-300 hover:scale-105 active:scale-[.98]"
                        style={{
                          background:
                            "linear-gradient(135deg,#7B2CBF 0%,#9D4EDD 100%)",
                          boxShadow: "0 8px 24px rgba(123,44,191,.5)",
                        }}
                      >
                        <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
                        <Play className="w-5 h-5 relative z-10" fill="white" />
                        <span className="relative z-10">
                          {isSeries && firstEpisode
                            ? `Mulai Episode ${firstEpisode.episodeNumber}`
                            : "Tonton Sekarang"}
                        </span>
                      </Link>
                      <button
                        onClick={() => movie && toggleList(movie)}
                        className="flex items-center gap-2.5 px-6 py-4 rounded-2xl text-[15px] font-semibold text-white transition-all duration-300 hover:scale-105 active:scale-[.98]"
                        style={{
                          background: saved
                            ? "rgba(157,78,221,.25)"
                            : "rgba(255,255,255,.1)",
                          border: saved
                            ? "1px solid rgba(157,78,221,.5)"
                            : "1px solid rgba(255,255,255,.2)",
                          backdropFilter: "blur(10px)",
                          WebkitBackdropFilter: "blur(10px)",
                        }}
                      >
                        {saved ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                        {saved ? "Tersimpan" : "Daftar Saya"}
                      </button>
                    </div>

                    {movie?.overview && (
                      <p
                        className="text-[15px] leading-relaxed m-0 max-w-[560px] line-clamp-3"
                        style={{ color: "rgba(255,255,255,.65)" }}
                      >
                        {movie.overview}
                      </p>
                    )}
                  </div>
                </div>

                {isSeries && (
                  <div style={{ animation: "fadeIn .5s ease .3s both" }}>
                    <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                      <h2 className="font-display font-bold text-[20px] m-0">
                        Episode{" "}
                        {currentSeason?.episodes?.length
                          ? `1–${currentSeason.episodes.length}`
                          : ""}
                      </h2>
                      {seasons.length > 1 && (
                        <select
                          value={activeSeason}
                          onChange={(e) => setActiveSeason(Number(e.target.value))}
                          className="text-[13px] px-3 py-2 rounded-lg font-semibold cursor-pointer outline-none"
                          style={{
                            background: "rgba(255,255,255,.08)",
                            border: "1px solid rgba(255,255,255,.15)",
                            color: "#fff",
                            backdropFilter: "blur(10px)",
                          }}
                        >
                          {seasons.map((s, i) => (
                            <option
                              key={s.id}
                              value={i}
                              style={{ background: "#0B0E18", color: "#fff" }}
                            >
                              {s.name || `Season ${s.seasonNumber}`}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {currentSeason?.episodes?.length ? (
                      <div className="flex gap-4 overflow-x-auto no-scrollbar pb-3 -mx-1 px-1">
                        {currentSeason.episodes.map((ep) => (
                          <Link
                            key={ep.id}
                            href={`/tonton/${slug}?type=tv&episodeId=${encodeURIComponent(ep.id)}`}
                            className="group/ep flex-none w-[230px] sm:w-[260px] rounded-xl overflow-hidden transition-all duration-300 hover:-translate-y-1"
                            style={{
                              background: "rgba(255,255,255,.05)",
                              border: "1px solid rgba(255,255,255,.12)",
                            }}
                          >
                            <div className="relative w-full aspect-video overflow-hidden">
                              {ep.stillPath ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={img(ep.stillPath, "w300")}
                                  alt={ep.name}
                                  className="w-full h-full object-cover transition-transform duration-500 group-hover/ep:scale-105"
                                  loading="lazy"
                                />
                              ) : (
                                <div
                                  className="w-full h-full flex items-center justify-center"
                                  style={{
                                    background:
                                      "linear-gradient(135deg,rgba(26,31,58,.8),rgba(13,17,40,1))",
                                  }}
                                >
                                  <Play className="w-8 h-8" style={{ color: "rgba(157,78,221,.4)" }} />
                                </div>
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/ep:opacity-100 transition-opacity duration-300">
                                <span
                                  className="w-11 h-11 rounded-full grid place-items-center"
                                  style={{
                                    background: "rgba(157,78,221,.9)",
                                    boxShadow: "0 0 20px rgba(123,44,191,.6)",
                                  }}
                                >
                                  <Play className="w-5 h-5" fill="white" />
                                </span>
                              </div>
                              <span
                                className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[11px] font-bold"
                                style={{ background: "rgba(5,7,15,.75)" }}
                              >
                                E{String(ep.episodeNumber).padStart(2, "0")}
                              </span>
                            </div>
                            <div className="px-3.5 py-3">
                              <p className="text-[13.5px] font-semibold truncate">
                                {ep.name || `Episode ${ep.episodeNumber}`}
                              </p>
                              {ep.overview && (
                                <p
                                  className="text-[12px] line-clamp-2 mt-0.5"
                                  style={{ color: "rgba(255,255,255,.45)" }}
                                >
                                  {ep.overview}
                                </p>
                              )}
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div
                        className="p-6 rounded-xl text-center text-[14px]"
                        style={{
                          background: "rgba(255,255,255,.05)",
                          border: "1px solid rgba(255,255,255,.1)",
                          color: "rgba(255,255,255,.5)",
                        }}
                      >
                        Episode untuk season ini belum tersedia.
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Content */}
        {data && (
          <div className="px-4 sm:px-6 lg:px-12 py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-[1.6fr_0.9fr] gap-10">
            <div className="min-w-0 flex flex-col gap-10">
              {cast.length > 0 && (
                <section>
                  <h2 className="font-display font-bold text-[22px] lg:text-[24px] m-0 mb-5 flex items-center gap-2.5">
                    <Users className="w-5 h-5" style={{ color: "#9D4EDD" }} />
                    Pemeran
                  </h2>
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-3">
                    {cast.slice(0, 20).map((c) => (
                      <div
                        key={c.id}
                        className="flex-none w-[100px] flex flex-col items-center gap-3 transition-transform duration-300 hover:-translate-y-1"
                      >
                        <div
                          className="w-20 h-20 rounded-full overflow-hidden flex-none"
                          style={{
                            background:
                              "linear-gradient(135deg,rgba(26,31,58,.8),rgba(13,17,40,.95))",
                            border: "2px solid rgba(157,78,221,.3)",
                            boxShadow: "0 4px 16px rgba(0,0,0,.4)",
                          }}
                        >
                          {c.profile ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={img(c.profile, "w185")}
                              alt={c.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full grid place-items-center text-[24px] font-bold" style={{ color: "rgba(255,255,255,.25)" }}>
                              {c.name.charAt(0)}
                            </div>
                          )}
                        </div>
                        <div className="text-center w-full">
                          <p className="text-[12px] font-semibold truncate" style={{ color: "rgba(255,255,255,.9)" }}>
                            {c.name}
                          </p>
                          <p className="text-[11px] truncate" style={{ color: "rgba(255,255,255,.45)" }}>
                            {c.character}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {videos.length > 0 && (
                <section>
                  <h2 className="font-display font-bold text-[22px] lg:text-[24px] m-0 mb-5 flex items-center gap-2.5">
                    <Film className="w-5 h-5" style={{ color: "#9D4EDD" }} />
                    Trailer &amp; Klip
                  </h2>
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-3">
                    {videos.slice(0, 6).map((clip) => (
                      <a
                        key={clip.key}
                        href={`https://www.youtube.com/watch?v=${clip.key}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-none w-[280px] sm:w-[320px] rounded-2xl overflow-hidden transition-all duration-300 hover:scale-[1.02]"
                        style={{
                          border: "1px solid rgba(255,255,255,.15)",
                          background: "rgba(255,255,255,.05)",
                        }}
                      >
                        <div className="relative aspect-video grid place-items-center bg-gradient-to-br from-[#10131F] to-[#0B0E18]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://img.youtube.com/vi/${clip.key}/hqdefault.jpg`}
                            alt={clip.name}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover opacity-80"
                          />
                          <div
                            className="relative w-14 h-14 rounded-full grid place-items-center"
                            style={{
                              background: "rgba(255,255,255,.2)",
                              border: "2px solid rgba(255,255,255,.4)",
                            }}
                          >
                            <span className="w-0 h-0 border-l-[12px] border-l-white border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent ml-1" />
                          </div>
                        </div>
                        <div className="px-4 py-3.5">
                          <div className="text-[14px] font-semibold truncate">{clip.name}</div>
                          <div className="text-[12px]" style={{ color: "rgba(255,255,255,.45)" }}>
                            {clip.type} · YouTube
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </section>
              )}

              {backdrops.length > 0 && (
                <section>
                  <h2 className="font-display font-bold text-[22px] lg:text-[24px] m-0 mb-5">
                    {videos.length > 0 ? "Lainnya" : "Galeri"}
                  </h2>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar pb-3">
                    {backdrops.map((bd, idx) => (
                      <div
                        key={`${bd.file_path}-${idx}`}
                        className="flex-none w-[300px] sm:w-[400px] rounded-xl overflow-hidden transition-transform duration-300 hover:scale-[1.02]"
                        style={{ border: "1px solid rgba(255,255,255,.1)" }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img(bd.file_path, "w780")}
                          alt=""
                          className="w-full h-auto object-cover"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <aside className="min-w-0 flex flex-col gap-5">
              <div
                className="p-6 rounded-2xl flex flex-col gap-5"
                style={{
                  background:
                    "linear-gradient(135deg,rgba(255,255,255,.1),rgba(255,255,255,.05))",
                  border: "1px solid rgba(255,255,255,.2)",
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                  boxShadow: "0 8px 32px rgba(0,0,0,.4)",
                }}
              >
                <div className="text-[11px] tracking-widest font-bold" style={{ color: "#9D4EDD" }}>
                  INFO
                </div>
                <div className="flex flex-col gap-4 text-[15px]">
                  <InfoRow label="Sutradara" value={directors} />
                  {cast.length > 0 && (
                    <InfoRow label="Pemeran" value={cast.slice(0, 3).map((c) => c.name).join(", ")} />
                  )}
                  <InfoRow label="Genre" value={movie?.genres?.map((g) => g.name).join(", ")} />
                  <InfoRow label="Negara" value={movie?.country} />
                  <InfoRow
                    label="Bahasa"
                    value={
                      data.tmdb?.originalLanguage
                        ? LANG_NAMES[data.tmdb.originalLanguage] || data.tmdb.originalLanguage
                        : ""
                    }
                  />
                  {data.languages?.length > 0 && (
                    <InfoRow label="Audio" value={data.languages.join(", ")} />
                  )}
                  <InfoRow label="Subtitle" value="Indonesia, English" />
                  <InfoRow label="Rilis" value={movie?.releaseDate} />
                  <InfoRow label="Status" value={data.tmdb?.status} />
                </div>
              </div>

              {!isSeries && (budget > 0 || revenue > 0) && (
                <div
                  className="p-6 rounded-2xl flex flex-col gap-4"
                  style={{
                    background:
                      "linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.04))",
                    border: "1px solid rgba(255,255,255,.15)",
                    backdropFilter: "blur(20px)",
                    WebkitBackdropFilter: "blur(20px)",
                  }}
                >
                  <div className="text-[11px] tracking-widest font-bold flex items-center gap-2" style={{ color: "#9D4EDD" }}>
                    <Clock className="w-3.5 h-3.5" /> BOX OFFICE
                  </div>
                  <div className="flex flex-col gap-4 text-[15px]">
                    {budget > 0 && <InfoRow label="Budget" value={fmtMoney(budget)} />}
                    {revenue > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="font-medium" style={{ color: "rgba(255,255,255,.5)" }}>
                          Pendapatan
                        </span>
                        <span
                          className="text-right font-bold"
                          style={{ color: revenue > budget ? "#22c55e" : "#ef4444" }}
                        >
                          {fmtMoney(revenue)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {productionCompanies.length > 0 && (
                <div
                  className="p-6 rounded-2xl flex flex-col gap-4"
                  style={{
                    background:
                      "linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.04))",
                    border: "1px solid rgba(255,255,255,.15)",
                    backdropFilter: "blur(20px)",
                    WebkitBackdropFilter: "blur(20px)",
                  }}
                >
                  <div className="text-[11px] tracking-widest font-bold flex items-center gap-2" style={{ color: "#9D4EDD" }}>
                    <Building2 className="w-3.5 h-3.5" /> PRODUKSI
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {productionCompanies.slice(0, 5).map((company) => (
                      <div
                        key={company.id}
                        className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl transition-all duration-300 hover:scale-105"
                        style={{
                          background: "rgba(255,255,255,.08)",
                          border: "1px solid rgba(255,255,255,.12)",
                        }}
                      >
                        {company.logo_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={img(company.logo_path, "w92")}
                            alt={company.name}
                            className="h-5 w-auto object-contain brightness-0 invert opacity-70"
                            loading="lazy"
                          />
                        ) : (
                          <span className="text-[13px] font-medium" style={{ color: "rgba(255,255,255,.65)" }}>
                            {company.name}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}

        <div className="h-12" />
      </div>
    </SiteChrome>
  );
}
