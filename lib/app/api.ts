import type {
  BrowseResponse,
  DetailResponse,
  MediaItem,
  Season,
  StatsResponse,
} from "./types";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store" });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok && !("data" in data)) {
    throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  }
  return data;
}

export interface BrowseParams {
  sort?: "popular" | "latest";
  page?: number;
  limit?: number;
  genre?: string;
  country?: string;
  type?: "movie" | "tv" | "all";
  source?: "idlix" | "ngefilm" | "all";
}

export async function browseCatalog(params: BrowseParams = {}): Promise<BrowseResponse> {
  const sp = new URLSearchParams();
  if (params.sort) sp.set("sort", params.sort);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  if (params.genre) sp.set("genre", params.genre);
  if (params.country) sp.set("country", params.country);
  if (params.type) sp.set("type", params.type);
  if (params.source) sp.set("source", params.source);
  return getJson<BrowseResponse>(`/api/catalog/browse?${sp.toString()}`);
}

export async function searchCatalog(
  query: string,
  type: "movie" | "tv" | "all" = "all",
): Promise<{ ok: boolean; data: MediaItem[]; pagination: { total: number } }> {
  const sp = new URLSearchParams({ q: query });
  if (type) sp.set("type", type);
  return getJson(`/api/catalog/search?${sp.toString()}`);
}

export async function fetchDetail(slug: string): Promise<DetailResponse> {
  return getJson<DetailResponse>(`/api/catalog/${encodeURIComponent(slug)}`);
}

export async function fetchEpisodes(slug: string): Promise<{ ok: boolean; seasons: Season[] }> {
  return getJson(`/api/catalog/${encodeURIComponent(slug)}/episodes`);
}

export async function fetchStats(): Promise<StatsResponse> {
  return getJson<StatsResponse>("/api/catalog/stats");
}

export function prefetchStream(slug: string, isTv: boolean, episodeId?: string) {
  const sp = new URLSearchParams();
  if (isTv) sp.set("type", "tv");
  if (episodeId) sp.set("episodeId", episodeId);
  fetch(`/api/prefetch/${encodeURIComponent(slug)}?${sp.toString()}`, {
    cache: "no-store",
  }).catch(() => {});
}

export function streamUrl(slug: string, isTv: boolean, episodeId?: string) {
  const sp = new URLSearchParams();
  if (isTv) sp.set("type", "tv");
  if (episodeId) sp.set("episodeId", episodeId);
  return `/api/stream/${encodeURIComponent(slug)}?${sp.toString()}`;
}
