import {
  loadCatalog,
  idlixBrowseList,
  idlixSearch,
  getIdlixDetailInfo,
  getIdlixTvEpisodes,
  type IdlixBrowseItem,
  type IdlixSeason,
  type BrowseFilters,
  type CatalogItem,
} from "./idlix";
import { idlixImage } from "./media";
import type { MovieDetail, MovieListItem } from "./types";
import { getTmdbEnriched, enrichByTitle, type TmdbEnriched, type TmdbCast, type TmdbCrew, type TmdbVideo, type TmdbSimilar } from "./tmdb";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ContentSource = "idlix" | "all";

export interface CatalogBrowseParams {
  sort: "popular" | "latest";
  page: number;
  limit: number;
  genre?: string;
  country?: string;
  mediaType?: "movie" | "tv" | "all";
}

export interface CatalogBrowseResult {
  items: MovieListItem[];
  total: number;
  totalPages: number;
  sources: ContentSource[];
}

export interface CatalogSearchParams {
  query: string;
  page: number;
  mediaType?: "movie" | "tv" | "all";
}

export interface CatalogSearchResult {
  items: MovieListItem[];
  total: number;
}

export interface GenreInfo {
  id: string;
  name: string;
  slug: string;
  count: number;
}

export interface CountryInfo {
  code: string;
  name: string;
  count: number;
}

export interface CatalogStats {
  catalogTotal: number;
  movies: number;
  series: number;
  genres: GenreInfo[];
  countries: CountryInfo[];
}

export interface DetailPayload {
  movie: MovieDetail;
  videos: { name: string; key: string; site: string; type: string }[];
  languages: string[];
  certification: string;
  _source?: "idlix";
  _pageUrl?: string;
  _episodes?: { number: string; title: string; url: string }[];
  // TMDB enrichment
  tmdb?: {
    tagline: string;
    voteAverage: number;
    voteCount: number;
    status: string;
    originalLanguage: string;
    budget: number;
    revenue: number;
    productionCompanies: { id: number; name: string; logo_path: string | null }[];
    cast: TmdbCast[];
    crew: TmdbCrew[];
    directors: TmdbCrew[];
    videos: TmdbVideo[];
    similar: TmdbSimilar[];
    backdrops: { file_path: string; width: number; height: number }[];
    numberOfSeasons?: number;
    numberOfEpisodes?: number;
    logoPath: string | null;
  };
}

// ---------------------------------------------------------------------------
// Browse item mapping
// ---------------------------------------------------------------------------

function idlixBrowseItemToMovieListItem(item: IdlixBrowseItem): MovieListItem {
  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    posterPath: item.posterPath,
    backdropPath: item.backdropPath,
    releaseDate: item.releaseDate,
    voteAverage: item.voteAverage,
    quality: item.quality,
    country: item.country,
    runtime: item.runtime,
    genres: item.genres,
    hasVideo: true,
    isSeries: item.isSeries,
    numberOfSeasons: item.numberOfSeasons,
    overview: item.overview,
    source: "idlix",
    logoPath: item.logoPath || null,
  };
}

// ---------------------------------------------------------------------------
// catalogBrowse - unified browse merging both providers
// ---------------------------------------------------------------------------

export async function catalogBrowse(params: CatalogBrowseParams): Promise<CatalogBrowseResult> {
  const {
    sort,
    page,
    limit,
    genre,
    country,
    mediaType = "all",
  } = params;

  const sources: ContentSource[] = [];
  let items: MovieListItem[] = [];
  let total = 0;

  try {
    const filters: BrowseFilters = { genre, country, mediaType };
    const result = await idlixBrowseList(sort, page, limit, filters);
    items = result.items.map(idlixBrowseItemToMovieListItem);
    total = result.total;
    sources.push("idlix");
  } catch {
    // Return an empty page instead of failing the whole request.
  }

  if (!total) total = items.length;
  const totalPages = Math.max(2, Math.ceil(total / limit));

  return { items, total, totalPages, sources };
}

// ---------------------------------------------------------------------------
// catalogSearch - unified search
// ---------------------------------------------------------------------------

export async function catalogSearch(params: CatalogSearchParams): Promise<CatalogSearchResult> {
  const { query, page, mediaType = "all" } = params;

  if (!query.trim()) return { items: [], total: 0 };

  const results: MovieListItem[] = [];

  try {
    const idlixResults = await idlixSearch(query.trim(), page, mediaType);
    results.push(...idlixResults.map(idlixBrowseItemToMovieListItem));
  } catch {}

  const queryLower = query.trim().toLowerCase();
  const sorted = results.sort((a, b) => {
    const aTitle = a.title.toLowerCase();
    const bTitle = b.title.toLowerCase();
    
    const aExact = aTitle === queryLower;
    const bExact = bTitle === queryLower;
    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    
    const aStarts = aTitle.startsWith(queryLower);
    const bStarts = bTitle.startsWith(queryLower);
    if (aStarts && !bStarts) return -1;
    if (!aStarts && bStarts) return 1;
    
    const aIndex = aTitle.indexOf(queryLower);
    const bIndex = bTitle.indexOf(queryLower);
    if (aIndex !== -1 && bIndex === -1) return -1;
    if (aIndex === -1 && bIndex !== -1) return 1;
    if (aIndex !== -1 && bIndex !== -1 && aIndex !== bIndex) return aIndex - bIndex;
    
    return aTitle.localeCompare(bTitle);
  });

  return { items: sorted, total: sorted.length };
}

// ---------------------------------------------------------------------------
// catalogDetail - IDLIX
// ---------------------------------------------------------------------------

// Merge TMDB data into base payload
function applyTmdbEnrichment(payload: DetailPayload, tmdb: TmdbEnriched): DetailPayload {
  const movie = payload.movie;

  // Fill missing poster/backdrop from TMDB
  if (!movie.posterPath && tmdb.posterPath) movie.posterPath = tmdb.posterPath;
  if (!movie.backdropPath && tmdb.backdropPath) movie.backdropPath = tmdb.backdropPath;
  // Prefer TMDB images when provider only has low-quality ones
  if (tmdb.posterPath && !movie.posterPath.startsWith("/")) movie.posterPath = tmdb.posterPath;
  if (tmdb.backdropPath && !movie.backdropPath.startsWith("/")) movie.backdropPath = tmdb.backdropPath;

  // Fill missing fields
  if (!movie.overview && tmdb.overview) movie.overview = tmdb.overview;
  if (!movie.runtime && tmdb.runtime) movie.runtime = tmdb.runtime;
  if (!movie.voteAverage && tmdb.voteAverage) movie.voteAverage = tmdb.voteAverage.toFixed(1);
  if (!movie.releaseDate && tmdb.releaseDate) movie.releaseDate = tmdb.releaseDate;
  if (!movie.director && tmdb.directors.length > 0) movie.director = tmdb.directors.map(d => d.name).join(", ");

  // Enrich cast from TMDB (more complete with profile photos)
  if (tmdb.cast.length > movie.cast.length) {
    movie.cast = tmdb.cast.slice(0, 15).map(c => ({
      id: String(c.id),
      name: c.name,
      character: c.character,
      profilePath: c.profile_path,
    }));
  }

  // Enrich genres from TMDB if missing
  if (movie.genres.length === 0 && tmdb.genres.length > 0) {
    movie.genres = tmdb.genres.map(g => ({ id: String(g.id), name: g.name }));
  }

  // Certification
  if (!payload.certification && tmdb.certification) {
    payload.certification = tmdb.certification;
  }

  // Videos (trailers)
  if (payload.videos.length === 0 && tmdb.videos.length > 0) {
    payload.videos = tmdb.videos.map(v => ({
      name: v.name,
      key: v.key,
      site: v.site,
      type: v.type,
    }));
  }

  // TMDB enrichment block for the frontend
  payload.tmdb = {
    tagline: tmdb.tagline,
    voteAverage: tmdb.voteAverage,
    voteCount: tmdb.voteCount,
    status: tmdb.status,
    originalLanguage: tmdb.originalLanguage,
    budget: tmdb.budget,
    revenue: tmdb.revenue,
    productionCompanies: tmdb.productionCompanies,
    cast: tmdb.cast.slice(0, 20),
    crew: tmdb.crew,
    directors: tmdb.directors,
    videos: tmdb.videos,
    similar: tmdb.similar,
    backdrops: tmdb.backdrops,
    numberOfSeasons: tmdb.numberOfSeasons,
    numberOfEpisodes: tmdb.numberOfEpisodes,
    logoPath: tmdb.logoPath,
  };

  return payload;
}

// Build a detail payload from the local catalog. Used as a fallback when the
// live IDLIX detail API fails (e.g. the host IP is rate-limited or blocked).
function catalogItemToMovieDetail(item: CatalogItem): MovieDetail {
  return {
    id: String(item.id || item.slug),
    slug: item.slug,
    title: item.title,
    posterPath: idlixImage(item.posterPath, "w500") || idlixImage(item.backdropPath, "w500"),
    backdropPath: idlixImage(item.backdropPath, "w1280") || idlixImage(item.posterPath, "w500"),
    releaseDate: item.releaseDate || "",
    voteAverage: item.voteAverage ? String(item.voteAverage) : "",
    runtime: item.runtime || 0,
    quality: item.quality || "",
    country: item.country || "",
    overview: item.overview || "",
    director: item.director || "",
    genres: (item.genres || []).slice(0, 3).map((g) => ({
      id: String(g.id ?? g.name ?? ""),
      name: g.name,
    })),
    cast: (item.cast || []).slice(0, 12).map((c) => ({
      id: String(c.id ?? ""),
      name: c.name,
      character: c.character ?? "",
      profilePath: c.profilePath ?? null,
    })),
    contentType: item.isSeries ? "tv" : "movie",
    isSeries: !!item.isSeries,
    numberOfSeasons: item.numberOfSeasons ?? (item.isSeries ? 1 : 0),
    logoPath: item.logoPath || null,
  };
}

export async function catalogDetail(slug: string): Promise<DetailPayload> {
  let payload: DetailPayload | null = null;

  // Titles already present in the local catalog can be served instantly.
  // The live detail API is often unreachable/rate-limited from some hosts, and
  // waiting for it used to add ~40s before falling back to this same data.
  // Warm the live cache in the background instead of blocking the response.
  const localItem = loadCatalog().items.find((it) => it.slug === slug);

  if (localItem) {
    payload = {
      movie: catalogItemToMovieDetail(localItem),
      videos: [],
      languages: [],
      certification: "",
      _source: "idlix",
    };
    void getIdlixDetailInfo(slug).catch(() => {});
  } else {
    try {
      const info = await getIdlixDetailInfo(slug);
      payload = {
        movie: info.movie,
        videos: [],
        languages: [],
        certification: "",
        _source: "idlix",
      };
    } catch (err) {
      console.log(
        `[CATALOG-DETAIL] IDLIX detail failed for "${slug}" (${(err as Error).message})`
      );
    }
  }

  if (!payload) throw new Error("not found");

  // Enrich with TMDB (non-blocking — if TMDB fails, return base data)
  try {
    const mediaType = payload.movie.contentType === "tv" ? "tv" as const : "movie" as const;

    // Try to find TMDB match: first by ID in cast/genre (TMDB IDs from Idlix), then by title search
    let tmdbData: TmdbEnriched | null = null;

    // If we have a numeric ID that looks like a TMDB ID
    const numId = parseInt(payload.movie.id);
    if (numId > 1000) {
      try {
        tmdbData = await getTmdbEnriched(numId, mediaType);
      } catch {
        // Not a TMDB ID, fall through
      }
    }

    // Fallback: search by title
    if (!tmdbData) {
      let title = payload.movie.title;
      let year = payload.movie.releaseDate?.slice(0, 4);

      // Strip trailing "(YYYY)" from imported titles and extract year
      const yearMatch = title.match(/\((\d{4})\)\s*$/);
      if (yearMatch) {
        title = title.replace(/\s*\(\d{4}\)\s*$/, "").trim();
        if (!year) year = yearMatch[1];
      }

      console.log(`[TMDB-ENRICH] source=${payload._source} title="${title}" year="${year}" mediaType=${mediaType}`);
      tmdbData = await enrichByTitle(title, year, mediaType);
      console.log(`[TMDB-ENRICH] result=${tmdbData ? `OK id=${tmdbData.tmdbId}` : "NULL"}`);
    }

    if (tmdbData) {
      payload = applyTmdbEnrichment(payload, tmdbData);
    }
  } catch (e) {
    console.log(`[TMDB-ENRICH] ERROR: ${(e as Error).message}`);
    // TMDB enrichment is optional — return base data
  }

  return payload;
}

// ---------------------------------------------------------------------------
// catalogEpisodes - TV episode list
// ---------------------------------------------------------------------------

export async function catalogEpisodes(slug: string): Promise<IdlixSeason[]> {
  return getIdlixTvEpisodes(slug);
}

// ---------------------------------------------------------------------------
// catalogStats - full catalog genre/country analysis
// ---------------------------------------------------------------------------

const COUNTRY_NAMES: Record<string, string> = {
  US: "USA", KR: "Korea", JP: "Jepang", GB: "Inggris",
  CN: "China", CA: "Kanada", FR: "Prancis", TH: "Thailand",
  IN: "India", DE: "Jerman", ES: "Spanyol", AU: "Australia",
  PH: "Filipina", MY: "Malaysia", IT: "Italia", HK: "Hong Kong",
  MX: "Meksiko", BR: "Brasil", TW: "Taiwan", TR: "Turki",
  ID: "Indonesia", AR: "Argentina", SE: "Swedia", DK: "Denmark",
  SG: "Singapura", NZ: "Selandia Baru", BE: "Belgia", PL: "Polandia",
  ZA: "Afrika Selatan", NO: "Norwegia", RU: "Rusia",
};

let _statsCache: { data: CatalogStats; at: number } | null = null;

export function catalogStats(): CatalogStats {
  if (_statsCache && Date.now() - _statsCache.at < 10 * 60 * 1000) {
    return _statsCache.data;
  }

  const cat = loadCatalog();
  const genreMap = new Map<string, GenreInfo>();
  const countryMap = new Map<string, number>();
  let movies = 0;
  let series = 0;

  for (const item of cat.items) {
    if (item.isSeries) series++;
    else movies++;

    for (const g of item.genres || []) {
      const slug = (g.slug || g.name).toLowerCase().replace(/\s+/g, "-");
      const existing = genreMap.get(slug);
      if (existing) {
        existing.count++;
      } else {
        genreMap.set(slug, {
          id: String(g.id || slug),
          name: g.name,
          slug,
          count: 1,
        });
      }
    }

    const c = (item.country || "").trim();
    if (c) countryMap.set(c, (countryMap.get(c) || 0) + 1);
  }

  const stats: CatalogStats = {
    catalogTotal: cat.items.length,
    movies,
    series,
    genres: [...genreMap.values()].sort((a, b) => b.count - a.count),
    countries: [...countryMap.entries()]
      .map(([code, count]) => ({
        code,
        name: COUNTRY_NAMES[code] || code,
        count,
      }))
      .sort((a, b) => b.count - a.count),
  };

  _statsCache = { data: stats, at: Date.now() };
  return stats;
}
