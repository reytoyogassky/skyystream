// Shared catalog/media domain types for the client UI.

export interface MediaItem {
  id: string;
  title: string;
  slug: string;
  posterPath: string;
  backdropPath: string;
  releaseDate: string;
  voteAverage: string;
  quality: string;
  country: string;
  runtime: number;
  genres: { id: string; name: string }[];
  hasVideo: boolean;
  isSeries?: boolean;
  numberOfSeasons?: number;
  overview?: string;
  source?: "idlix";
  logoPath?: string | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BrowseResponse {
  ok: boolean;
  data: MediaItem[];
  pagination: Pagination;
}

export interface TmdbCast {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbVideo {
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface TmdbSimilar {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  media_type?: string;
}

export interface DetailMovie {
  id: string;
  title: string;
  slug: string;
  posterPath: string;
  backdropPath: string;
  releaseDate: string;
  voteAverage: string;
  runtime: number;
  quality: string;
  country: string;
  overview: string;
  director: string;
  genres: { id: string; name: string }[];
  cast: { id: string; name: string; character: string; profilePath: string | null }[];
  contentType: string;
  isSeries?: boolean;
  numberOfSeasons?: number;
  logoPath?: string | null;
}

export interface TmdbCrew {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface DetailResponse {
  ok: boolean;
  movie: DetailMovie;
  videos: TmdbVideo[];
  languages: string[];
  certification: string;
  _source?: "idlix";
  tmdb?: {
    tagline: string;
    voteAverage: number;
    voteCount: number;
    status: string;
    originalLanguage: string;
    budget?: number;
    revenue?: number;
    productionCompanies: { id: number; name: string; logo_path: string | null }[];
    cast: TmdbCast[];
    crew?: TmdbCrew[];
    directors: TmdbCast[];
    videos: TmdbVideo[];
    similar: TmdbSimilar[];
    backdrops: { file_path: string; width: number; height: number }[];
    numberOfSeasons?: number;
    numberOfEpisodes?: number;
    logoPath: string | null;
  };
}

export interface Episode {
  id: string;
  number: string;
  title: string;
  url: string;
}

export interface Season {
  id: string;
  seasonNumber: number;
  name: string;
  overview: string;
  posterPath: string | null;
  airDate: string;
  episodeCount: number;
  episodes: {
    id: string;
    episodeNumber: number;
    name: string;
    overview: string;
    stillPath: string | null;
    airDate: string;
    runtime: number;
    voteAverage: string;
  }[];
}

export interface StreamResponse {
  streamUrl?: string;
  expiresAt?: number;
  videoId?: string;
  title?: string;
  maxHeight?: number;
  subtitles?: { lang: string; label: string; url: string }[];
  servers?: { name: string; url: string }[];
  error?: string;
  code?: string;
}

export interface StatsResponse {
  ok: boolean;
  catalogTotal: number;
  movies: number;
  series: number;
  genres: { id: string; name: string; slug: string; count: number }[];
  countries: { code: string; name: string; count: number }[];
}

export function qualityOf(item: MediaItem): string {
  return item.quality || "HD";
}

export function yearOf(date?: string): string {
  return date ? date.slice(0, 4) : "";
}

export function ratingOf(item: MediaItem): string {
  const n = parseFloat(item.voteAverage || "0");
  if (!n) return "";
  return n.toFixed(1).replace(".", ",");
}
