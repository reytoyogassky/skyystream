import { execFile } from "child_process";
import { promisify } from "util";
import { createHash } from "crypto";
import { readFileSync, writeFileSync, existsSync, mkdtempSync, unlinkSync, rmdirSync, statSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import type { MovieDetail } from "./types";

const execFileAsync = promisify(execFile);

export const IDLIX_BASE = (
  process.env.IDLIX_BASE_URL || "https://z3.idlixku.com"
).replace(/\/+$/, "");

const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36";

export type Json = { [key: string]: unknown };

// ==== Local JSON catalog loader ====
export interface CatalogItem {
  id: string;
  slug: string;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  voteAverage: string | number;
  country: string;
  runtime: number;
  genres: { id?: string; name: string; slug?: string }[];
  overview: string;
  contentType: string;
  isSeries: boolean;
  numberOfSeasons: number;
  quality?: string;
  popularityScore?: number;
  viewCount?: number;
  cast?: { id?: string; name: string; character: string; profilePath: string | null }[];
  director?: string;
  tagline?: string;
  status?: string;
  productionCompanies?: { id?: number; name: string; logoPath?: string | null }[];
  networks?: { id?: number; name: string; logoPath?: string | null }[];
  voteCount?: number;
  source?: "idlix" | "ngefilm";
  tmdbLogoPath?: string | null;
  tmdbBackdropPath?: string | null;
  logoPath?: string | null;
  seasons?: {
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
  }[];
}

export interface CatalogData {
  items: CatalogItem[];
  total: number;
  scrapedAt: string;
}

let _catalog: CatalogData | null = null;
let _catalogLoadedAt = 0;
let _catalogMtime = 0;
export function loadCatalog(): CatalogData {
  try {
    const path = join(process.cwd(), "public", "idlix-data", "catalog.json");
    if (!existsSync(path)) {
      _catalog = { items: [], total: 0, scrapedAt: "" };
      _catalogLoadedAt = Date.now();
      _catalogMtime = 0;
      return _catalog;
    }
    // Reload immediately whenever the scraper replaces the file, otherwise
    // fall back to a 5 minute TTL.
    const mtime = statSync(path).mtimeMs;
    if (_catalog && mtime === _catalogMtime && Date.now() - _catalogLoadedAt < 5 * 60 * 1000) {
      return _catalog;
    }
    _catalog = JSON.parse(readFileSync(path, "utf8")) as CatalogData;
    _catalogLoadedAt = Date.now();
    _catalogMtime = mtime;
  } catch {
    _catalog = { items: [], total: 0, scrapedAt: "" };
    _catalogLoadedAt = Date.now();
    _catalogMtime = 0;
  }
  return _catalog;
}

interface ScraperResult {
  streamUrl: string;
  expiresAt: number;
  videoId?: string;
  title?: string;
  maxHeight?: number;
  subtitles: { lang: string; label: string; url: string }[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function curlGet(url: string, referer: string): Promise<Json | null> {
  try {
    const { stdout } = await execFileAsync("curl", [
      "-s", "-A", DESKTOP_UA,
      "-H", "Accept: application/json",
      "-H", `Referer: ${referer}`,
      "-w", "\n%{http_code}",
      "--connect-timeout", "5",
      "--max-time", "15",
      url,
    ], { timeout: 25000, maxBuffer: 4 * 1024 * 1024 });
    const statusMatch = stdout.match(/\n(\d{3})\n?$/);
    const status = statusMatch ? parseInt(statusMatch[1], 10) : 200;
    if (status !== 200) return null;
    const idx = stdout.lastIndexOf("\n" + status);
    const body = idx > 0 ? stdout.slice(0, idx) : stdout;
    return JSON.parse(body);
  } catch {
    return null;
  }
}

async function curlPost(url: string, data: unknown, referer: string, useMobileUA = false): Promise<Json | null> {
  try {
    const ua = useMobileUA ? MOBILE_UA : DESKTOP_UA;
    const headers: string[] = [
      "-s", "-A", ua,
      "-H", "Accept: */*",
      "-H", `Referer: ${referer}`,
      "-H", `Origin: ${IDLIX_BASE}`,
      "-X", "POST",
      "-w", "\n%{http_code}",
      "--connect-timeout", "5",
      "--max-time", "15",
    ];
    if (useMobileUA) {
      headers.push("-H", "Content-Type: text/plain");
      headers.push("-d", JSON.stringify(data));
      headers.push("-H", 'sec-ch-ua: "Not/A)Brand";v="99", "Chromium";v="148"');
      headers.push("-H", "sec-ch-ua-mobile: ?1");
      headers.push("-H", 'sec-ch-ua-platform: "Android"');
      headers.push("-H", "sec-fetch-dest: empty");
      headers.push("-H", "sec-fetch-mode: cors");
      headers.push("-H", "sec-fetch-site: cross-site");
    } else {
      headers.push("-H", "Content-Type: application/json");
      headers.push("-d", JSON.stringify(data));
    }
    headers.push(url);
    const { stdout } = await execFileAsync("curl", headers, {
      timeout: 25000,
      maxBuffer: 4 * 1024 * 1024,
    });
    const statusMatch = stdout.match(/\n(\d{3})\n?$/);
    const status = statusMatch ? parseInt(statusMatch[1], 10) : 200;
    if (status !== 200) return null;
    const idx = stdout.lastIndexOf("\n" + status);
    const body = idx > 0 ? stdout.slice(0, idx) : stdout;
    return JSON.parse(body);
  } catch {
    return null;
  }
}

// Cookie-jar aware curl helpers for streaming (session must persist across requests)
async function curlWithCookies(
  method: "GET" | "POST",
  url: string,
  referer: string,
  cookieJar: string,
  body?: unknown,
  useMobileUA = false
): Promise<Json | null> {
  try {
    const ua = useMobileUA ? MOBILE_UA : DESKTOP_UA;
    const args: string[] = [
      "-s", "-A", ua,
      "-H", "Accept: */*",
      "-H", `Referer: ${referer}`,
      "-c", cookieJar,
      "-b", cookieJar,
      "-w", "\n%{http_code}",
      "--connect-timeout", "5",
      "--max-time", "15",
    ];
    if (method === "POST") {
      args.push("-H", `Origin: ${IDLIX_BASE}`, "-X", "POST");
      if (useMobileUA) {
        args.push("-H", "Content-Type: text/plain");
        args.push("-H", 'sec-ch-ua: "Not/A)Brand";v="99", "Chromium";v="148"');
        args.push("-H", "sec-ch-ua-mobile: ?1");
        args.push("-H", 'sec-ch-ua-platform: "Android"');
        args.push("-H", "sec-fetch-dest: empty");
        args.push("-H", "sec-fetch-mode: cors");
        args.push("-H", "sec-fetch-site: cross-site");
      } else {
        args.push("-H", "Content-Type: application/json");
      }
      args.push("-d", JSON.stringify(body ?? {}));
    }
    args.push(url);
    const { stdout } = await execFileAsync("curl", args, {
      timeout: 25000,
      maxBuffer: 4 * 1024 * 1024,
    });
    const statusMatch = stdout.match(/\n(\d{3})\n?$/);
    const status = statusMatch ? parseInt(statusMatch[1], 10) : 200;
    if (status !== 200) return null;
    const idx = stdout.lastIndexOf("\n" + status);
    const body2 = idx > 0 ? stdout.slice(0, idx) : stdout;
    return JSON.parse(body2);
  } catch {
    return null;
  }
}

function makeCookieJar(): string {
  const dir = mkdtempSync(join(tmpdir(), "idlix-"));
  return join(dir, "cookies.txt");
}

function cleanupCookieJar(path: string) {
  try { unlinkSync(path); } catch { /* ignore */ }
  try { rmdirSync(join(path, "..")); } catch { /* ignore */ }
}

// ==== IDLIX account session ====
// Guest playback on z3 requires solving Cloudflare Turnstile inside a real
// browser (~20s per new title). A signed-in account gets play-info without the
// Turnstile challenge (the 15s gate still applies), so the whole flow can run
// over curl. Optional: set IDLIX_EMAIL/IDLIX_PASSWORD to enable this path.
const IDLIX_EMAIL = process.env.IDLIX_EMAIL || "";
const IDLIX_PASSWORD = process.env.IDLIX_PASSWORD || "";
const IDLIX_CLIENT_FP = createHash("sha256").update("skyy-idlix-web").digest("hex");
const IDLIX_AUTH_JAR = join(tmpdir(), "skyy-idlix-auth-jar.txt");
const AUTH_TTL_MS = 10 * 60 * 1000;
let authReadyAt = 0;
let authPromise: Promise<boolean> | null = null;

async function curlIdlixAuth(
  method: "POST",
  pathname: string,
  body: unknown
): Promise<{ status: number; body: string }> {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      [
        "-s", "-A", DESKTOP_UA,
        "-H", "Accept: application/json",
        "-H", "Content-Type: application/json",
        "-H", `X-Client-Fp: ${IDLIX_CLIENT_FP}`,
        "-H", `Origin: ${IDLIX_BASE}`,
        "-H", `Referer: ${IDLIX_BASE}/`,
        "-c", IDLIX_AUTH_JAR,
        "-b", IDLIX_AUTH_JAR,
        "-X", method,
        "-d", JSON.stringify(body ?? {}),
        "-w", "\n%{http_code}",
        "--connect-timeout", "5",
        "--max-time", "20",
        `${IDLIX_BASE}${pathname}`,
      ],
      { timeout: 30000, maxBuffer: 4 * 1024 * 1024 }
    );
    const statusMatch = stdout.match(/\n(\d{3})\n?$/);
    const status = statusMatch ? parseInt(statusMatch[1], 10) : 0;
    const idx = stdout.lastIndexOf("\n" + status);
    return { status, body: idx > 0 ? stdout.slice(0, idx) : stdout };
  } catch {
    return { status: 0, body: "" };
  }
}

async function ensureIdlixSession(): Promise<boolean> {
  if (!IDLIX_EMAIL || !IDLIX_PASSWORD) return false;
  if (authReadyAt && Date.now() - authReadyAt < AUTH_TTL_MS && existsSync(IDLIX_AUTH_JAR)) {
    return true;
  }
  if (authPromise) return authPromise;

  authPromise = (async () => {
    // Prefer refreshing the stored session; fall back to a full login.
    if (existsSync(IDLIX_AUTH_JAR)) {
      const refreshed = await curlIdlixAuth("POST", "/api/auth/refresh", {});
      if (refreshed.status === 200) {
        authReadyAt = Date.now();
        return true;
      }
    }
    const login = await curlIdlixAuth("POST", "/api/auth/login", {
      identifier: IDLIX_EMAIL,
      password: IDLIX_PASSWORD,
      // IDLIX caps active sessions (4 on the regular plan). Opting in to
      // replacement lets the server evict an old session instead of failing
      // with AUTH_DEVICE_LIMIT_REACHED when every slot is already taken.
      replaceExistingSessions: true,
    });
    if (login.status === 200) {
      authReadyAt = Date.now();
      return true;
    }
    authReadyAt = 0;
    try { unlinkSync(IDLIX_AUTH_JAR); } catch { /* ignore */ }
    return false;
  })().finally(() => {
    authPromise = null;
  });

  return authPromise;
}

function parsePlayPayload(play: Json | null): ScraperResult | null {
  if (!play || play.code !== "ok" || !play.url) return null;
  return {
    streamUrl: String(play.url),
    expiresAt: (Number(play.expiresAt ?? 0) || Math.floor(Date.now() / 1000) + 7200) * 1000,
    videoId: play.videoId ? String(play.videoId) : undefined,
    maxHeight: play.maxHeight ? Number(play.maxHeight) : undefined,
    subtitles: (Array.isArray(play.subtitles) ? play.subtitles : [])
      .map((s: Json) => ({
        lang: String(s.lang ?? ""),
        label: String(s.label ?? ""),
        url: String(s.path ?? s.url ?? ""),
      }))
      .filter((s) => s.url && s.label),
  };
}

// The claim response returns a relative redeem URL (usually
// "/watch/session/redeem") that lives under /api, not at the site root.
function resolveIdlixApiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const p = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return p === "/api" || p.startsWith("/api/") ? `${IDLIX_BASE}${p}` : `${IDLIX_BASE}/api${p}`;
}

async function claimWatchSession(
  gateToken: string,
  referer: string,
  jar: string,
  verificationToken?: string
): Promise<Json | null> {
  const payload = verificationToken
    ? { gateToken, verificationToken }
    : { gateToken };

  let claim = (await curlWithCookies(
    "POST",
    `${IDLIX_BASE}/api/watch/session/claim`,
    referer,
    jar,
    payload
  )) as Json | null;

  for (let i = 0; i < 10; i++) {
    if (!claim || claim.kind !== "pending") break;
    const remaining = Number(claim.remainingMs ?? 0);
    await sleep(Math.min(Math.max(0, remaining) + 60, 20000));
    claim = await curlWithCookies(
      "POST",
      `${IDLIX_BASE}/api/watch/session/claim`,
      referer,
      jar,
      payload
    );
  }
  return claim;
}

// Since the z3 domain, guest playback is behind a Cloudflare Turnstile gate.
// Turnstile binds the token to the browser session (including its egress IP),
// so play-info -> claim -> redeem must all run inside one real browser. We do
// that with patchright (undetected Chromium); see scripts/idlix_play.py.
function pythonExecutable(): string {
  if (process.env.TURNSTILE_PYTHON) return process.env.TURNSTILE_PYTHON;
  const venv = join(process.cwd(), "tools", "Turnstile-Solver", "venv");
  return process.platform === "win32"
    ? join(venv, "Scripts", "python.exe")
    : join(venv, "bin", "python");
}

async function resolveStreamWithBrowser(
  playInfoPath: string,
  referer: string
): Promise<ScraperResult | null> {
  const script = join(process.cwd(), "scripts", "idlix_play.py");
  try {
    const { stdout } = await execFileAsync(
      pythonExecutable(),
      [script, "--base", IDLIX_BASE, "--play-info", playInfoPath, "--referer", referer],
      { timeout: 150_000, maxBuffer: 8 * 1024 * 1024 }
    );
    const line = stdout.trim().split(/\r?\n/).filter(Boolean).pop() ?? "{}";
    const data = JSON.parse(line) as {
      ok?: boolean;
      url?: string;
      expiresAt?: number;
      videoId?: string;
      maxHeight?: number;
      subtitles?: { lang?: string; label?: string; url?: string }[];
    };
    if (!data.ok || !data.url) return null;
    return {
      streamUrl: data.url,
      expiresAt: (Number(data.expiresAt ?? 0) || Math.floor(Date.now() / 1000) + 7200) * 1000,
      videoId: data.videoId ? String(data.videoId) : undefined,
      maxHeight: data.maxHeight ? Number(data.maxHeight) : undefined,
      subtitles: (data.subtitles ?? [])
        .map((s) => ({
          lang: String(s.lang ?? ""),
          label: String(s.label ?? ""),
          url: String(s.url ?? ""),
        }))
        .filter((s) => s.url && s.label),
    };
  } catch {
    return null;
  }
}

export class IdlixVerificationRequiredError extends Error {
  readonly code = "verification_required";
  constructor() {
    super(
      "IDLIX meminta verifikasi tambahan. Pastikan IDLIX_EMAIL dan IDLIX_PASSWORD di .env.local sudah benar, lalu coba lagi."
    );
    this.name = "IdlixVerificationRequiredError";
  }
}

export class IdlixLoginRequiredError extends Error {
  readonly code = "login_required";
  constructor(message: string) {
    super(message);
    this.name = "IdlixLoginRequiredError";
  }
}

async function getGateAndRedeem(
  playInfoPath: string,
  referer: string
): Promise<ScraperResult | null> {
  // Playback sekarang memakai sesi akun IDLIX (tanpa Turnstile solver).
  if (!IDLIX_EMAIL || !IDLIX_PASSWORD) {
    throw new IdlixLoginRequiredError(
      "Isi IDLIX_EMAIL dan IDLIX_PASSWORD di .env.local untuk memutar film/series."
    );
  }
  const authenticated = await ensureIdlixSession();
  if (!authenticated) {
    throw new IdlixLoginRequiredError(
      "Login IDLIX gagal. Periksa kembali IDLIX_EMAIL dan IDLIX_PASSWORD di .env.local."
    );
  }
  const jar = IDLIX_AUTH_JAR;
  const playInfoUrl = `${IDLIX_BASE}${playInfoPath}`;
  try {
    // A rejected claim (usually "requested a moment too early") invalidates the
    // gate, so retry with a fresh play-info instead of failing the whole scrape.
    for (let attempt = 0; attempt < 3; attempt++) {
      // Step 1: Get play-info (gate token)
      const pi = await curlWithCookies("GET", playInfoUrl, referer, jar);
      if (!pi) return null;

      // Some responses skip the gate and hand out the playable payload directly.
      const direct = parsePlayPayload(pi);
      if (direct) return direct;
      if (pi.kind !== "gate") return null;

      // Dengan sesi akun, play-info semestinya tidak lagi meminta Turnstile.
      // Jika tetap diminta, jangan jalankan solver browser: minta pengguna
      // memeriksa akunnya.
      const verification = pi.verification as Json | undefined;
      if (verification && verification.siteKey) {
        throw new IdlixVerificationRequiredError();
      }

      const gt = String(pi.gateToken ?? "");
      if (!gt) return null;

      // Step 2: Wait for the gate to unlock.
      // unlockAt/serverNow are IDLIX clock values. Subtracting the local clock
      // (or capping the sleep at 15s) makes us claim early whenever the host
      // clock drifts or the gate lasts a full 15s, and the API then answers
      // "Invalid playback session".
      const unlockAt = Number(pi.unlockAt ?? 0);
      const serverNow = Number(pi.serverNow ?? 0);
      const waitMs = unlockAt > 0 ? (serverNow > 0 ? unlockAt - serverNow : unlockAt - Date.now()) : 0;
      if (waitMs > 0) {
        await sleep(Math.min(waitMs + 500, 25000));
      }

      // Step 3: Claim session (same cookie jar to maintain session)
      const claim = await claimWatchSession(gt, referer, jar);
      if (!claim || !claim.claim || !claim.redeemUrl) continue;

      // Step 4: Redeem (same identity/flow as the site's browser player)
      const play = await curlWithCookies(
        "POST",
        resolveIdlixApiUrl(String(claim.redeemUrl)),
        referer,
        jar,
        { claim: claim.claim, mode: "browser" }
      );
      const result = parsePlayPayload(play);
      if (result) return result;
    }
    return null;
  } finally {
    if (!authenticated) cleanupCookieJar(jar);
  }
}

async function getMovieStreamDirect(slug: string): Promise<ScraperResult> {
  const referer = `${IDLIX_BASE}/movie/${slug}`;

  // Try local catalog first (avoids Cloudflare challenge on detail API)
  const catalog = loadCatalog();
  const catalogItem = catalog.items.find((it) => it.slug === slug && !it.isSeries && it.source !== "ngefilm");
  let uuid: string | undefined;
  let title: string | undefined;

  if (catalogItem?.id) {
    uuid = catalogItem.id;
    title = catalogItem.title;
  } else {
    // Fallback: fetch from API
    const detail = await curlGet(`${IDLIX_BASE}/api/movies/${slug}`, referer);
    if (!detail || !detail.id) throw new Error("movie not found");
    uuid = String(detail.id);
    title = detail.title ? String(detail.title) : undefined;
  }

  const result = await getGateAndRedeem(`/api/watch/play-info/movie/${uuid}`, referer);
  if (!result) throw new Error("no stream from scraper");
  result.title = title;
  return result;
}

async function getTvStreamDirect(slug: string, episodeId?: string): Promise<ScraperResult> {
  const referer = `${IDLIX_BASE}/series/${slug}`;

  if (!episodeId) {
    // Try catalog first for first episode ID
    const catalog = loadCatalog();
    const catalogItem = catalog.items.find((it) => it.slug === slug && it.isSeries && it.source !== "ngefilm");
    const firstSeason = catalogItem?.seasons?.find((s) => s.episodes?.length > 0);
    const firstEp = firstSeason?.episodes?.[0];

    if (firstEp?.id) {
      episodeId = String(firstEp.id);
    } else {
      // Fallback: fetch from API
      const detail = await curlGet(`${IDLIX_BASE}/api/series/${slug}`, referer);
      if (!detail || !detail.id) throw new Error("series not found");
      const ds = detail.defaultSeason as Json | undefined;
      const eps = (ds?.episodes ?? []) as Json[];
      const first = eps.find((e) => e.hasVideo !== false) ?? eps[0];
      if (!first) throw new Error("no episodes");
      episodeId = String(first.id);
    }
  }

  // Try multiple play-info paths
  for (const pathPrefix of [
    "/api/watch/play-info/episode/",
    "/api/watch/play-info/tv-episode/",
    "/api/watch/play-info/series-episode/",
  ]) {
    const result = await getGateAndRedeem(`${pathPrefix}${episodeId}`, referer);
    if (result) return result;
  }
  throw new Error("no stream from scraper");
}

export interface Subtitle {
  lang: string;
  label: string;
  url: string;
}

export interface StreamInfo {
  streamUrl: string;
  expiresAt: number;
  videoId?: string;
  title?: string;
  durationSec?: number;
  maxHeight?: number;
  subtitles: Subtitle[];
}

export interface IdlixBrowseItem {
  id: string;
  slug: string;
  title: string;
  posterPath: string;
  backdropPath: string;
  releaseDate: string;
  voteAverage: string;
  quality: string;
  country: string;
  runtime: number;
  genres: { id: string; name: string }[];
  contentType: "movie" | "tv";
  isSeries: boolean;
  numberOfSeasons: number;
  overview: string;
  logoPath?: string | null;
}

function idlixPlaceholder(seed: string, kind: "poster" | "backdrop"): string {
  return `/api/placeholder?seed=${encodeURIComponent(seed)}&kind=${kind}`;
}

function idlixImage(
  poster: string | null | undefined,
  backdrop: string | null | undefined,
  seed: string,
  kind: "poster" | "backdrop"
): string {
  const first = poster || backdrop || "";
  if (!first) return idlixPlaceholder(seed, kind);
  if (first.startsWith("http") || first.startsWith("/")) return first;
  return idlixPlaceholder(seed, kind);
}

function mapBrowseItem(it: Json): IdlixBrowseItem | null {
  if (typeof it.slug !== "string" || typeof it.title !== "string") return null;
  const ctype = String(it.contentType ?? "movie");
  const isSeries = ctype === "tv_series" || ctype === "series" || ctype === "tv";
  const vote = Number(it.voteAverage ?? 0);
  const seed = it.title;
  return {
    id: String(it.id ?? ""),
    slug: it.slug,
    title: it.title,
    posterPath: idlixImage(String(it.posterPath ?? ""), String(it.backdropPath ?? ""), seed, "poster"),
    backdropPath: idlixImage(String(it.backdropPath ?? ""), String(it.posterPath ?? ""), seed, "backdrop"),
    releaseDate: String(it.releaseDate ?? it.firstAirDate ?? ""),
    voteAverage: vote > 0 ? vote.toFixed(1) : "",
    quality: String(it.quality ?? ""),
    country: String(it.country ?? ""),
    runtime: Number(it.runtime ?? 0),
    genres: (Array.isArray(it.genres) ? it.genres : [])
      .slice(0, 3)
      .map((g) => {
        const o = g as Json;
        return { id: String(o.id ?? o.tmdbId ?? ""), name: String(o.name ?? "") };
      }),
    contentType: isSeries ? "tv" : "movie",
    isSeries,
    numberOfSeasons: Number(it.numberOfSeasons ?? 0),
    overview: String(it.overview ?? ""),
  };
}

// ==== IDLIX browse (katalog) - pakai curl, biasanya work ====
async function curl(args: string[]): Promise<{ status: number; body: string }> {
  try {
    const { stdout } = await execFileAsync("curl", args, {
      timeout: 30000,
      maxBuffer: 8 * 1024 * 1024,
    });
    const statusMatch = stdout.match(/\n(\d{3})\n?$/);
    const status = statusMatch ? parseInt(statusMatch[1], 10) : 200;
    const idx = stdout.lastIndexOf("\n" + status);
    const body = idx > 0 ? stdout.slice(0, idx) : stdout;
    return { status, body };
  } catch {
    return { status: 0, body: "" };
  }
}

async function curlJson(method: "GET" | "POST", pathname: string, referer: string, body?: unknown): Promise<Json> {
  const baseArgs = [
    "-s",
    "-A", DESKTOP_UA,
    "-H", "Accept: application/json",
    "-H", `Referer: ${referer}`,
    "--connect-timeout", "5",
    "--max-time", "12",
    "-w", "\n%{http_code}",
  ];
  let args: string[];
  if (method === "POST") {
    args = [
      ...baseArgs,
      "-H", "Content-Type: application/json",
      "-H", "Origin: " + IDLIX_BASE,
      "-X", "POST",
      "-d", body ? JSON.stringify(body) : "{}",
      `${IDLIX_BASE}${pathname}`,
    ];
  } else {
    args = [...baseArgs, `${IDLIX_BASE}${pathname}`];
  }
  const res = await curl(args);
  if (res.status !== 200) throw new Error(`IDLIX ${method} ${pathname} -> ${res.status}`);
  if (!res.body) return {};
  try { return JSON.parse(res.body); } catch { throw new Error("invalid JSON"); }
}

function localItemToBrowseItem(it: CatalogItem): IdlixBrowseItem {
  const seed = it.title || it.slug;
  return {
    id: it.id,
    slug: it.slug,
    title: it.title,
    posterPath: idlixImage(it.posterPath || "", "", seed, "poster"),
    backdropPath: idlixImage(it.backdropPath || "", "", seed, "backdrop"),
    releaseDate: it.releaseDate,
    voteAverage: String(it.voteAverage || ""),
    quality: it.quality || "",
    country: it.country,
    runtime: it.runtime,
    genres: (it.genres || []).slice(0, 3).map((g) => ({ id: g.id || g.name, name: g.name })),
    contentType: it.isSeries ? "tv" : "movie",
    isSeries: it.isSeries,
    numberOfSeasons: it.numberOfSeasons,
    overview: it.overview,
    logoPath: it.logoPath || null,
  };
}

export interface BrowseFilters {
  genre?: string;
  country?: string;
  mediaType?: "movie" | "tv" | "all";
}

export interface BrowseResult {
  items: IdlixBrowseItem[];
  total: number;
  totalPages: number;
}

const filteredBrowseCache = new Map<string, { data: BrowseResult; at: number }>();

export async function idlixBrowseList(
  sort: "popular" | "latest",
  page = 1,
  limit = 24,
  filters?: BrowseFilters
): Promise<BrowseResult> {
  const genre = filters?.genre || "";
  const country = filters?.country || "";
  const mediaType = filters?.mediaType || "all";
  const cat = loadCatalog();
  // Include catalog version so a fresh scrape invalidates cached pages.
  const key = `${cat.scrapedAt}|${sort}|${page}|${limit}|${genre}|${country}|${mediaType}`;

  const hit = filteredBrowseCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.data;

  let items = cat.items.filter((it) => it.source !== "ngefilm");

  // Server-side filtering
  if (mediaType === "movie") {
    items = items.filter((it) => !it.isSeries);
  } else if (mediaType === "tv") {
    items = items.filter((it) => it.isSeries);
  }

  if (genre) {
    items = items.filter((it) =>
      (it.genres || []).some((g) => {
        const gName = g.name.toLowerCase();
        const gSlug = (g.slug || g.name).toLowerCase().replace(/\s+/g, "-");
        return gName === genre.toLowerCase() || gSlug === genre.toLowerCase();
      })
    );
  }

  if (country) {
    const cf = country.toUpperCase();
    items = items.filter((it) => (it.country || "").toUpperCase() === cf);
  }

  if (sort === "latest") {
    items = [...items].sort((a, b) => (b.releaseDate || "").localeCompare(a.releaseDate || ""));
  } else {
    items = [...items].sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0));
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const pageItems = items.slice(start, start + limit).map(localItemToBrowseItem);

  const result: BrowseResult = { items: pageItems, total, totalPages };
  filteredBrowseCache.set(key, { data: result, at: Date.now() });
  return result;
}

const detailCache = new Map<string, { data: Json; contentType: "movie" | "tv"; at: number }>();
// Short negative cache: when IDLIX is unreachable, don't make every request wait
// for the upstream timeout again. A minute is enough for transient outages.
const detailFailCache = new Map<string, number>();
const detailInFlight = new Map<string, Promise<{ data: Json; contentType: "movie" | "tv" }>>();

function isUsableDetail(data: Json | null | undefined): data is Json {
  if (!data) return false;
  if (String(data.error ?? "").includes("not found")) return false;
  return Boolean(data.id || data.title || data.slug || data.name);
}

export async function idlixDetail(
  slug: string
): Promise<{ data: Json; contentType: "movie" | "tv" }> {
  const hit = detailCache.get(slug);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) {
    return { data: hit.data, contentType: hit.contentType };
  }

  const failedAt = detailFailCache.get(slug);
  if (failedAt && Date.now() - failedAt < 60 * 1000) {
    throw new Error("IDLIX detail temporarily unavailable");
  }

  // Share one request between concurrent callers (metadata + client fetch).
  const pending = detailInFlight.get(slug);
  if (pending) return pending;

  const task = (async (): Promise<{ data: Json; contentType: "movie" | "tv" }> => {
    // Query both endpoints in parallel instead of waiting for the movie call to
    // time out before trying the series call.
    const [movieRes, seriesRes] = await Promise.allSettled([
      curlJson("GET", `/api/movies/${slug}`, `${IDLIX_BASE}/movie/${slug}`),
      curlJson("GET", `/api/series/${slug}`, `${IDLIX_BASE}/series/${slug}`),
    ]);

    const movieData = movieRes.status === "fulfilled" ? movieRes.value : null;
    const seriesData = seriesRes.status === "fulfilled" ? seriesRes.value : null;

    let result: { data: Json; contentType: "movie" | "tv" } | null = null;
    if (isUsableDetail(movieData)) {
      result = { data: movieData, contentType: "movie" };
    } else if (isUsableDetail(seriesData)) {
      result = { data: seriesData, contentType: "tv" };
    }

    if (!result) {
      detailFailCache.set(slug, Date.now());
      throw new Error("IDLIX detail unavailable");
    }

    detailFailCache.delete(slug);
    detailCache.set(slug, { ...result, at: Date.now() });
    return result;
  })();

  detailInFlight.set(slug, task);
  try {
    return await task;
  } finally {
    detailInFlight.delete(slug);
  }
}

export interface IdlixDetailInfo {
  movie: MovieDetail;
  contentType: "movie" | "tv";
}

export async function getIdlixDetailInfo(slug: string): Promise<IdlixDetailInfo> {
  const { data, contentType } = await idlixDetail(slug);
  const isSeries = contentType === "tv";
  const vote = Number(data.voteAverage ?? 0);
  const title = String(data.title ?? "");
  const seed = title || slug;

  const movie: MovieDetail = {
    id: String(data.id ?? slug),
    slug,
    title,
    posterPath: idlixImage(
      String(data.posterPath ?? ""),
      String(data.backdropPath ?? ""),
      seed,
      "poster"
    ),
    backdropPath: idlixImage(
      String(data.backdropPath ?? ""),
      String(data.posterPath ?? ""),
      seed,
      "backdrop"
    ),
    releaseDate: String(data.releaseDate ?? data.firstAirDate ?? ""),
    voteAverage: vote > 0 ? vote.toFixed(1) : "",
    runtime: Number(data.runtime ?? 0),
    quality: String(data.quality ?? ""),
    country: String(data.country ?? ""),
    overview: String(data.overview ?? ""),
    director: isSeries
      ? String(
          (Array.isArray(data.createdBy) && data.createdBy[0]
            ? (data.createdBy[0] as Json).name
            : "") ?? ""
        )
      : "",
    genres: (Array.isArray(data.genres) ? data.genres : [])
      .slice(0, 3)
      .map((g) => {
        const o = g as Json;
        return { id: String(o.id ?? o.tmdbId ?? ""), name: String(o.name ?? "") };
      }),
    cast: (Array.isArray(data.cast) ? data.cast : []).slice(0, 12).map((c) => {
      const o = c as Json;
      return {
        id: String(o.id ?? o.tmdbPersonId ?? ""),
        name: String(o.name ?? ""),
        character: String(o.character ?? ""),
        profilePath: typeof o.profilePath === "string" ? o.profilePath : null,
      };
    }),
    contentType,
    isSeries,
    numberOfSeasons: Number(data.numberOfSeasons ?? (isSeries ? 1 : 0)),
    logoPath: typeof data.logoPath === "string" && data.logoPath && data.logoPath !== "null" ? data.logoPath : null,
  };
  return { movie, contentType };
}

export interface IdlixEpisode {
  id: string;
  episodeNumber: number;
  name: string;
  overview: string;
  stillPath: string;
  airDate: string;
  runtime: number;
  hasVideo: boolean;
  seasonNumber: number;
}

export interface IdlixSeason {
  id: string;
  seasonNumber: number;
  name: string;
  posterPath: string;
  episodes: IdlixEpisode[];
}

const tvEpisodesCache = new Map<string, { data: IdlixSeason[]; at: number }>();
const tvEpisodesFailCache = new Map<string, number>();
const tvEpisodesInFlight = new Map<string, Promise<IdlixSeason[]>>();

export async function getIdlixTvEpisodes(idlixSlug: string): Promise<IdlixSeason[]> {
  const hit = tvEpisodesCache.get(idlixSlug);
  if (hit && Date.now() - hit.at < 20 * 60 * 1000) return hit.data;

  // Try local catalog first
  const cat = loadCatalog();
  const found = cat.items.find((it) => it.slug === idlixSlug && it.source !== "ngefilm");
  if (found && found.seasons && found.seasons.length > 0) {
    const result: IdlixSeason[] = found.seasons.map((s) => ({
      id: s.id,
      seasonNumber: s.seasonNumber,
      name: s.name,
      posterPath: s.posterPath ?? "",
      episodes: s.episodes.map((ep) => ({
        id: ep.id,
        episodeNumber: ep.episodeNumber,
        name: ep.name,
        overview: ep.overview ?? "",
        stillPath: ep.stillPath ?? "",
        airDate: ep.airDate ?? "",
        runtime: ep.runtime ?? 0,
        hasVideo: true,
        seasonNumber: s.seasonNumber,
      })),
    }));
    result.sort((a, b) => a.seasonNumber - b.seasonNumber);
    tvEpisodesCache.set(idlixSlug, { data: result, at: Date.now() });
    return result;
  }

  // Upstream recently failed: return an empty list immediately instead of
  // blocking the episode endpoint for another timeout.
  const failedAt = tvEpisodesFailCache.get(idlixSlug);
  if (failedAt && Date.now() - failedAt < 60 * 1000) return [];

  const pending = tvEpisodesInFlight.get(idlixSlug);
  if (pending) return pending;

  const task = (async (): Promise<IdlixSeason[]> => {
    try {
      const referer = `${IDLIX_BASE}/series/${idlixSlug}`;
      const detail = await curlJson("GET", `/api/series/${idlixSlug}`, referer);

      const rawSeasons = (Array.isArray(detail.seasons) ? detail.seasons : []) as {
        id: string; seasonNumber: number; name: string; posterPath?: string;
      }[];

      // Fetch every season in parallel; a long series used to take one full
      // timeout per season when the upstream was slow.
      const result = await Promise.all(
        rawSeasons.map(async (s): Promise<IdlixSeason> => {
          let episodes: IdlixEpisode[] = [];
          try {
            const seasonData = (await curlJson(
              "GET",
              `/api/series/${idlixSlug}/season/${s.seasonNumber}`,
              referer
            )) as { season?: { episodes?: unknown } };
            const rawEpisodes = seasonData.season?.episodes;
            if (Array.isArray(rawEpisodes)) {
              episodes = (rawEpisodes as IdlixEpisode[]).map((e) => ({
                ...e,
                seasonNumber: s.seasonNumber,
              }));
            }
          } catch {}
          return {
            id: s.id,
            seasonNumber: s.seasonNumber,
            name: s.name,
            posterPath: s.posterPath ?? "",
            episodes: episodes.filter((e) => e.hasVideo !== false),
          };
        })
      );

      result.sort((a, b) => a.seasonNumber - b.seasonNumber);
      if (result.length > 0) {
        tvEpisodesCache.set(idlixSlug, { data: result, at: Date.now() });
        tvEpisodesFailCache.delete(idlixSlug);
      } else {
        tvEpisodesFailCache.set(idlixSlug, Date.now());
      }
      return result;
    } catch {
      tvEpisodesFailCache.set(idlixSlug, Date.now());
      return [];
    }
  })();

  tvEpisodesInFlight.set(idlixSlug, task);
  try {
    return await task;
  } finally {
    tvEpisodesInFlight.delete(idlixSlug);
  }
}

// ==== STREAM - pure Node.js (no Python) ====
const streamCache = new Map<string, StreamInfo>();
const inFlight = new Map<string, Promise<StreamInfo>>();

// Persist resolved stream URLs so a dev-server restart (or a burst of requests
// before the in-memory cache warms) does not pay the full Turnstile solve again.
// Majorplay URLs stay valid until their signed `expiresAt`, so this is safe.
const STREAM_DISK_CACHE = join(tmpdir(), "skyy-idlix-streams.json");
let diskCacheLoaded = false;

function loadDiskStreamCache() {
  if (diskCacheLoaded) return;
  diskCacheLoaded = true;
  try {
    if (!existsSync(STREAM_DISK_CACHE)) return;
    const raw = JSON.parse(readFileSync(STREAM_DISK_CACHE, "utf8")) as Record<string, StreamInfo>;
    const now = Date.now();
    for (const [key, info] of Object.entries(raw)) {
      if (info && typeof info.streamUrl === "string" && Number(info.expiresAt) - now > 5 * 60 * 1000) {
        streamCache.set(key, info);
      }
    }
  } catch {
    /* corrupt cache - ignore */
  }
}

function persistStreamCache() {
  try {
    const out: Record<string, StreamInfo> = {};
    for (const [key, info] of streamCache) out[key] = info;
    writeFileSync(STREAM_DISK_CACHE, JSON.stringify(out));
  } catch {
    /* best effort */
  }
}

function evictCache() {
  if (streamCache.size > 200) {
    const keys = [...streamCache.keys()];
    for (let i = 0; i < 50; i++) streamCache.delete(keys[i]);
  }
}

function scraperToStreamInfo(s: ScraperResult): StreamInfo {
  return {
    streamUrl: s.streamUrl,
    expiresAt: s.expiresAt,
    videoId: s.videoId,
    title: s.title,
    maxHeight: s.maxHeight,
    subtitles: s.subtitles || [],
  };
}

function movieKey(slug: string) {
  return `movie::${slug}`;
}

function tvKey(slug: string, episodeId?: string) {
  return episodeId ? `ep::${episodeId}` : `series::${slug}`;
}

export function getCachedStream(slug: string, isTv: boolean, episodeId?: string): StreamInfo | null {
  loadDiskStreamCache();
  const key = isTv ? tvKey(slug, episodeId) : movieKey(slug);
  const cached = streamCache.get(key);
  if (cached && cached.expiresAt - Date.now() > 5 * 60 * 1000) return cached;
  return null;
}

function startScrapeStream(
  cacheKey: string,
  scraper: () => Promise<ScraperResult>
): Promise<StreamInfo> {
  const pending = inFlight.get(cacheKey);
  if (pending) return pending;

  const task: Promise<StreamInfo> = scraper()
    .then((s) => {
      if (!s || !s.streamUrl) throw new Error("no stream from scraper");
      const info = scraperToStreamInfo(s);
      streamCache.set(cacheKey, info);
      evictCache();
      persistStreamCache();
      return info;
    })
    .finally(() => {
      inFlight.delete(cacheKey);
    });

  inFlight.set(cacheKey, task);
  return task;
}

export function startMovieScrape(slug: string): void {
  loadDiskStreamCache();
  const key = movieKey(slug);
  if (streamCache.has(key) && streamCache.get(key)!.expiresAt - Date.now() > 5 * 60 * 1000) return;
  startScrapeStream(key, () => getMovieStreamDirect(slug)).catch(() => {});
}

export function startTvScrape(slug: string, episodeId?: string): void {
  loadDiskStreamCache();
  const key = tvKey(slug, episodeId);
  if (streamCache.has(key) && streamCache.get(key)!.expiresAt - Date.now() > 5 * 60 * 1000) return;
  startScrapeStream(key, () => getTvStreamDirect(slug, episodeId)).catch(() => {});
}

export async function getMovieStream(slug: string, force = false): Promise<StreamInfo> {
  loadDiskStreamCache();
  const key = movieKey(slug);
  if (force) streamCache.delete(key);
  const cached = streamCache.get(key);
  if (cached && cached.expiresAt - Date.now() > 5 * 60 * 1000) return cached;
  return startScrapeStream(key, () => getMovieStreamDirect(slug));
}

export async function getTvStream(slug: string, force = false, episodeId?: string): Promise<StreamInfo> {
  loadDiskStreamCache();
  const key = tvKey(slug, episodeId);
  if (force) streamCache.delete(key);
  const cached = streamCache.get(key);
  if (cached && cached.expiresAt - Date.now() > 5 * 60 * 1000) return cached;
  return startScrapeStream(key, () => getTvStreamDirect(slug, episodeId));
}

const slugCache = new Map<string, { slug: string | null; at: number }>();

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

async function findIdlixSlugByType(
  title: string,
  year: string | undefined,
  contentTypes: string[]
): Promise<string | null> {
  const key = `${normalizeTitle(title)}::${year ?? ""}::${contentTypes.join(",")}`;
  const hit = slugCache.get(key);
  if (hit && Date.now() - hit.at < 12 * 60 * 60 * 1000) return hit.slug;

  let slug: string | null = null;
  try {
    const data = await curlJson(
      "GET",
      `/api/search?q=${encodeURIComponent(title)}`,
      `${IDLIX_BASE}/search?q=${encodeURIComponent(title)}`
    );
    const results: Json[] = Array.isArray(data.results) ? (data.results as Json[]) : [];
    const filtered = results.filter(
      (r) =>
        contentTypes.includes(String(r.contentType)) &&
        typeof r.slug === "string" &&
        typeof r.title === "string"
    ) as { title: string; slug: string; releaseDate?: string; contentType?: string }[];

    const nt = normalizeTitle(title);
    let best = filtered.find((m) => normalizeTitle(m.title) === nt) ?? null;
    if (!best && year) {
      const years = [year, String(Number(year) + 1), String(Math.max(0, Number(year) - 1))];
      best =
        filtered.find(
          (m) => normalizeTitle(m.title) === nt && years.includes((m.releaseDate ?? "").slice(0, 4))
        ) ??
        filtered.find((m) => years.includes((m.releaseDate ?? "").slice(0, 4))) ??
        null;
    }
    slug = best ? best.slug : (filtered[0]?.slug ?? null);
  } catch {
    slug = null;
  }

  slugCache.set(key, { slug, at: Date.now() });
  return slug;
}

export async function findIdlixSlug(title: string, year?: string): Promise<string | null> {
  return findIdlixSlugByType(title, year, ["movie"]);
}

export async function findIdlixTvSlug(title: string, year?: string): Promise<string | null> {
  return findIdlixSlugByType(title, year, ["tv_series"]);
}

export async function idlixSearch(
  query: string,
  page = 1,
  mediaType: "movie" | "tv" | "all" = "all"
): Promise<IdlixBrowseItem[]> {
  try {
    const data = await curlJson(
      "GET",
      `/api/search?q=${encodeURIComponent(query)}&page=${page}`,
      `${IDLIX_BASE}/search?q=${encodeURIComponent(query)}`
    );
    const raw: Json[] = Array.isArray(data.results) ? (data.results as Json[]) : [];
    const mapped = raw
      .map((it) => mapBrowseItem(it))
      .filter((x): x is IdlixBrowseItem => x !== null);
    if (mediaType === "all") return mapped;
    return mapped.filter((it) => (mediaType === "tv" ? it.isSeries : !it.isSeries));
  } catch {
    return [];
  }
}

// Legacy exports - kept for API route compatibility
export async function idlixGet(pathname: string, referer: string): Promise<Json> {
  return curlJson("GET", pathname, referer);
}

export async function idlixPost(pathname: string, referer: string, body: unknown): Promise<Json> {
  return curlJson("POST", pathname, referer, body);
}

export async function redeemClaim(redeemUrl: string, claim: string): Promise<Json> {
  const result = await curlPost(redeemUrl, { claim }, `${IDLIX_BASE}/`, true);
  return (result ?? {}) as Json;
}
