"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { fetchDetail, fetchEpisodes } from "@/lib/app/api";
import type { DetailResponse, Season } from "@/lib/app/types";
import { yearOf } from "@/lib/app/types";
import { PosterImage } from "@/components/media-card";
import { SiteChrome } from "@/components/site-chrome";
import { useLibrary } from "@/components/library-provider";
import { IconPlay, IconPlus, IconStar, IconArrowLeft, IconChevronRight } from "@/components/icons";

const TMDB = "https://image.tmdb.org/t/p";

function profile(path: string | null): string {
  return path ? `${TMDB}/w185${path}` : "";
}

export default function DetailPage() {
  return (
    <Suspense
      fallback={
        <SiteChrome>
          <div className="px-4 lg:px-12 pt-10">
            <div className="flex gap-6">
              <div className="skeleton w-[200px] aspect-[2/3] rounded-2xl hidden sm:block" />
              <div className="flex-1 space-y-3">
                <div className="skeleton h-10 w-3/4 rounded-lg" />
                <div className="skeleton h-4 w-1/2 rounded" />
                <div className="skeleton h-4 w-full rounded" />
              </div>
            </div>
          </div>
        </SiteChrome>
      }
    >
      <DetailView />
    </Suspense>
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
  const isSeries = movie?.isSeries || movie?.contentType === "tv" || typeHint === "tv";
  const cast = data?.tmdb?.cast?.length
    ? data.tmdb.cast.map((c) => ({
        id: String(c.id),
        name: c.name,
        character: c.character,
        profile: c.profile_path,
      }))
    : (movie?.cast || []).map((c) => ({
        id: String(c.id),
        name: c.name,
        character: c.character,
        profile: c.profilePath,
      }));
  const directors = data?.tmdb?.directors || [];

  const currentSeason = seasons[activeSeason];
  const firstEpisode = currentSeason?.episodes?.[0];

  const watchHref = useMemo(() => {
    if (!movie) return "#";
    if (isSeries && firstEpisode) {
      return `/tonton/${slug}?type=tv&episodeId=${encodeURIComponent(firstEpisode.id)}`;
    }
    return `/tonton/${slug}${isSeries ? "?type=tv" : ""}`;
  }, [movie, isSeries, slug, firstEpisode]);

  if (error) {
    return (
      <SiteChrome>
        <div className="flex flex-col items-center justify-center py-32 px-6 text-center">
          <p className="font-display text-2xl font-bold mb-2">Tidak ditemukan</p>
          <p className="text-sm mb-6" style={{ color: "#A0AEC0" }}>
            Judul ini tidak tersedia atau gagal dimuat.
          </p>
          <Link href="/jelajahi" className="btn-purple">Kembali ke Jelajahi</Link>
        </div>
      </SiteChrome>
    );
  }

  return (
    <SiteChrome overlay>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg,#05070F 0%,#10131F 50%,#05070F 100%)" }} />
        <div className="absolute inset-0 opacity-50" style={{ background: "radial-gradient(ellipse at 75% 30%,#3B2A66 0%,#1B2140 45%,#10131F 100%)" }} />
        {movie?.backdropPath && (
          <div className="absolute inset-0">
            <PosterImage src={movie.backdropPath} alt={movie.title} className="w-full h-full object-cover opacity-40" />
          </div>
        )}
        <div className="absolute inset-0" style={{ background: "linear-gradient(0deg,rgba(5,7,15,.97) 0%,rgba(5,7,15,.3) 30%,transparent 70%)" }} />

        <div className="relative px-4 lg:px-12 pt-6 lg:pt-8 pb-8">
          <Link
            href="/jelajahi"
            className="inline-flex items-center gap-2.5 h-11 px-5 rounded-xl text-sm font-semibold mb-6"
            style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.15)" }}
          >
            <IconArrowLeft className="w-4 h-4" /> Kembali
          </Link>

          <div className="flex gap-5 lg:gap-9">
            <div className="hidden sm:block shrink-0">
              <div className="w-[150px] lg:w-[200px] aspect-[2/3] rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 16px 40px rgba(0,0,0,.5)" }}>
                {data ? (
                  <PosterImage src={movie?.posterPath || ""} alt={movie?.title || ""} className="w-full h-full object-cover" />
                ) : (
                  <div className="skeleton w-full h-full" />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3.5 max-w-[660px] min-w-0">
              {data ? (
                <>
                  <div className="flex gap-4 items-start sm:hidden">
                    <div className="w-[100px] aspect-[2/3] rounded-xl overflow-hidden shrink-0" style={{ border: "1px solid rgba(255,255,255,.1)" }}>
                      <PosterImage src={movie?.posterPath || ""} alt={movie?.title || ""} className="w-full h-full object-cover" />
                    </div>
                    <h1 className="font-display font-black leading-[1.1] tracking-tight text-2xl">{movie?.title}</h1>
                  </div>
                  <h1 className="hidden sm:block font-display font-black leading-[1.05] tracking-tight text-4xl lg:text-5xl m-0">
                    {movie?.title}
                  </h1>

                  {data.tmdb?.tagline && (
                    <p className="italic font-light text-sm" style={{ color: "rgba(255,255,255,.6)" }}>
                      “{data.tmdb.tagline}”
                    </p>
                  )}

                  <div className="flex items-center gap-3 text-sm flex-wrap" style={{ color: "rgba(255,255,255,.7)" }}>
                    {movie && parseFloat(movie.voteAverage) > 0 && (
                      <span className="flex items-center gap-1.5 font-bold" style={{ color: "#22c55e" }}>
                        <IconStar className="w-4 h-4" />
                        {parseFloat(movie.voteAverage).toFixed(1).replace(".", ",")}
                        {data.tmdb?.voteCount ? (
                          <span className="font-normal text-[13px]" style={{ color: "#A0AEC0" }}>
                            ({data.tmdb.voteCount.toLocaleString("id-ID")})
                          </span>
                        ) : null}
                      </span>
                    )}
                    {yearOf(movie?.releaseDate) && <span className="font-semibold">{yearOf(movie?.releaseDate)}</span>}
                    {data.certification && (
                      <span className="px-2 py-0.5 rounded-md text-xs font-semibold" style={{ border: "1px solid rgba(255,255,255,.3)" }}>
                        {data.certification}
                      </span>
                    )}
                    {isSeries ? (
                      <span>{movie?.numberOfSeasons ? `${movie.numberOfSeasons} Season` : "Series"}</span>
                    ) : (
                      movie && movie.runtime > 0 && <span>{Math.floor(movie.runtime / 60)}j {movie.runtime % 60}m</span>
                    )}
                    {movie?.quality && <span>{movie.quality}</span>}
                  </div>

                  {movie?.genres && movie.genres.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {movie.genres.map((g) => (
                        <Link
                          key={g.id || g.name}
                          href={`/jelajahi?genre=${encodeURIComponent(g.name)}`}
                          className="px-3.5 py-1.5 rounded-full text-[13px] font-medium"
                          style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.12)" }}
                        >
                          {g.name}
                        </Link>
                      ))}
                    </div>
                  )}

                  {movie?.overview && (
                    <p className="text-[15px] leading-relaxed" style={{ color: "#CBD5E0" }}>{movie.overview}</p>
                  )}

                  <div className="flex gap-3 pt-1 flex-wrap">
                    <Link
                      href={watchHref}
                      className="flex items-center justify-center gap-3 h-14 px-8 rounded-2xl font-bold text-base"
                      style={{ background: "linear-gradient(135deg,#7B2CBF 0%,#9D4EDD 100%)", boxShadow: "0 8px 24px rgba(123,44,191,.5)" }}
                    >
                      <IconPlay className="w-5 h-5" /> Tonton Sekarang
                    </Link>
                    <button
                      onClick={() => movie && toggleList(movie)}
                      className="flex items-center gap-2.5 h-14 px-6 rounded-2xl font-semibold text-[15px]"
                      style={{ background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)" }}
                    >
                      <IconPlus className="w-5 h-5" /> {metadataInList(inList, slug) ? "Tersimpan" : "Daftar Saya"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3 w-full">
                  <div className="skeleton h-10 w-3/4 rounded-lg" />
                  <div className="skeleton h-4 w-1/2 rounded" />
                  <div className="skeleton h-4 w-full rounded" />
                  <div className="skeleton h-14 w-48 rounded-2xl mt-3" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Episodes */}
      {isSeries && seasons.length > 0 && (
        <div className="px-4 lg:px-12 pt-8">
          <h2 className="font-display text-xl font-semibold mb-4">Episode</h2>
          {seasons.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-4">
              {seasons.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSeason(i)}
                  className="shrink-0 rounded-full text-[13px] font-semibold"
                  style={{ height: 36, padding: "0 16px", background: activeSeason === i ? "#7B2CBF" : "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.1)", color: activeSeason === i ? "#fff" : "#A0AEC0" }}
                >
                  {s.name || `Season ${s.seasonNumber}`}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-2">
            {currentSeason?.episodes?.map((ep) => (
              <Link
                key={ep.id}
                href={`/tonton/${slug}?type=tv&episodeId=${encodeURIComponent(ep.id)}`}
                className="flex items-center gap-4 p-3 rounded-2xl transition hover:bg-white/5"
                style={{ border: "1px solid rgba(255,255,255,.08)" }}
              >
                <div className="w-24 sm:w-32 aspect-video rounded-lg overflow-hidden shrink-0" style={{ background: "#171B2A" }}>
                  {ep.stillPath ? (
                    <PosterImage src={ep.stillPath.startsWith("http") ? ep.stillPath : `${TMDB}/w300${ep.stillPath}`} alt={ep.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-lg font-bold" style={{ color: "#718096" }}>
                      E{ep.episodeNumber}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">
                    E{String(ep.episodeNumber).padStart(2, "0")} · {ep.name || "Episode " + ep.episodeNumber}
                  </p>
                  {ep.overview && <p className="text-xs line-clamp-2 mt-0.5" style={{ color: "#A0AEC0" }}>{ep.overview}</p>}
                </div>
                <IconPlay className="w-5 h-5 shrink-0" style={{ color: "#C9A0FF" }} />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Cast */}
      {cast.length > 0 && (
        <div className="px-4 lg:px-12 pt-9">
          <h2 className="font-display text-xl font-semibold mb-4">Pemeran</h2>
          <div className="flex gap-5 overflow-x-auto no-scrollbar pb-2">
            {cast.slice(0, 20).map((c) => (
              <div key={c.id} className="w-[84px] shrink-0 text-center">
                <div className="w-[72px] h-[72px] rounded-full overflow-hidden mx-auto mb-2" style={{ background: "#171B2A" }}>
                  {c.profile ? (
                    <PosterImage src={profile(c.profile)} alt={c.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xl font-bold" style={{ color: "#718096" }}>
                      {c.name?.charAt(0)}
                    </div>
                  )}
                </div>
                <p className="text-[13px] font-semibold leading-tight line-clamp-2">{c.name}</p>
                {c.character && <p className="text-[12px] mt-0.5 line-clamp-1" style={{ color: "#718096" }}>{c.character}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Directors / info */}
      {(directors.length > 0 || movie?.country) && (
        <div className="px-4 lg:px-12 pt-8 pb-4">
          <div className="flex flex-col gap-2 text-sm" style={{ color: "#A0AEC0" }}>
            {directors.length > 0 && (
              <p><span style={{ color: "#fff" }} className="font-semibold">Sutradara:</span> {directors.map((d) => d.name).join(", ")}</p>
            )}
            {movie?.country && (
              <p><span style={{ color: "#fff" }} className="font-semibold">Negara:</span> {movie.country}</p>
            )}
            {data?.tmdb?.productionCompanies?.length ? (
              <p><span style={{ color: "#fff" }} className="font-semibold">Produksi:</span> {data.tmdb.productionCompanies.map((p) => p.name).join(", ")}</p>
            ) : null}
          </div>
        </div>
      )}
    </SiteChrome>
  );
}

function metadataInList(inList: (slug: string) => boolean, slug: string) {
  return inList(slug);
}
