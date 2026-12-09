"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import type shaka from "shaka-player";
import {
  IconArrowLeft,
  IconBack10,
  IconForward10,
  IconPause,
  IconPlay,
  IconSettings,
  IconSubtitles,
  IconVolume,
  IconMute,
  IconFullscreen,
  IconExitFullscreen,
  IconChevronRight,
  IconRefresh,
} from "@/components/icons";

export interface PlayerSubtitle {
  lang: string;
  label: string;
  url: string;
}

export interface DashMeta {
  proxyPrefix: string;
  originalUrl?: string;
  pssh?: string;
  clearKeys?: Record<string, string>;
  drmType?: string;
  licenseUrl?: string;
}

interface Choice {
  key: string;
  label: string;
  active?: boolean;
}
interface Section {
  id: "quality" | "text";
  title: string;
  choices: Choice[];
}

interface VideoPlayerProps {
  kind: "hls" | "dash" | "mp4";
  src: string;
  dash?: DashMeta;
  title: string;
  meta?: string;
  poster?: string;
  live?: boolean;
  subtitles?: PlayerSubtitle[];
  onBack?: () => void;
  onRetry?: () => void;
  onError?: (message: string) => void;
  onEnded?: () => void;
  onNext?: () => void;
  serverLabel?: string;
  embedded?: boolean;
}

const LICENSE_KEY_SYSTEM: Record<string, string> = {
  widevine: "com.widevine.alpha",
  playready: "com.microsoft.playready",
  fairplay: "com.apple.fps",
};

function fmt(t: number): string {
  if (!Number.isFinite(t) || t < 0) return "00:00";
  const s = Math.floor(t % 60);
  const m = Math.floor((t / 60) % 60);
  const h = Math.floor(t / 3600);
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Indonesian subtitle if the stream offers one. */
function isIndonesian(lang?: string | null, label?: string | null): boolean {
  const primary = (lang || "").toLowerCase().split(/[-_]/)[0];
  return (
    primary === "id" ||
    primary === "ind" ||
    primary === "in" ||
    /indones/i.test(label || "")
  );
}

export function VideoPlayer({
  kind,
  src,
  dash,
  title,
  meta,
  poster,
  live,
  subtitles = [],
  onBack,
  onRetry,
  onError,
  onEnded,
  onNext,
  serverLabel,
  embedded = false,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const shakaRef = useRef<shaka.Player | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Label subtitle yang sedang dipilih ("" = nonaktif). */
  const subLabelRef = useRef("");

  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [controlsOn, setControlsOn] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sections, setSections] = useState<Section[]>([]);
  const [qualityLabel, setQualityLabel] = useState("Auto");
  const [fullscreen, setFullscreen] = useState(false);
  // bump to rebuild the engine on retry
  const [attempt, setAttempt] = useState(0);

  const showControls = useCallback(() => {
    setControlsOn(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused && !menuOpen) setControlsOn(false);
    }, 4500);
  }, [menuOpen]);

  /* ---------------- engine ---------------- */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    setReady(false);
    setError("");
    setSections([]);
    setQualityLabel("Auto");

    const fail = (msg: string) => {
      if (disposed) return;
      setError(msg || "Stream tidak dapat diputar.");
      onError?.(msg || "Stream tidak dapat diputar.");
    };

    if (kind === "hls") {
      (async () => {
        try {
          const mod = await import("hls.js");
          if (disposed) return;
          const HlsCtor = mod.default;
          if (HlsCtor.isSupported()) {
            // IDLIX/majorplay master manifests contain child playlist and segment
            // URLs without the signed `t` query, but the CDN rejects those with
            // 401. Re-append the master's auth query to every child request.
            const authQuery = (() => {
              try {
                const u = new URL(src, window.location.href);
                return u.searchParams.get("t") ? u.search.replace(/^\?/, "") : "";
              } catch {
                return "";
              }
            })();
            const hls = new HlsCtor({
              enableWorker: true,
              lowLatencyMode: true,
              backBufferLength: 30,
              maxBufferLength: 40,
              ...(authQuery
                ? {
                    xhrSetup: (xhr: XMLHttpRequest, url: string) => {
                      if (url.includes("?")) return;
                      xhr.open("GET", `${url}?${authQuery}`, true);
                    },
                  }
                : {}),
            });
            hlsRef.current = hls;
            hls.loadSource(src);
            hls.attachMedia(video);

            const sync = () => {
              if (disposed) return;
              const manual = hls.manualLevel;
              const qualityChoices: Choice[] = [
                { key: "auto", label: "Auto", active: manual === -1 },
                ...(hls.levels ?? [])
                  .map((level, i) => ({ level, i }))
                  .sort(
                    (a, b) =>
                      (b.level.height ?? 0) - (a.level.height ?? 0) ||
                      (b.level.bitrate ?? 0) - (a.level.bitrate ?? 0),
                  )
                  .map(({ level, i }) => ({
                    key: String(i),
                    label: level.height ? `${level.height}p` : `Level ${i + 1}`,
                    active: manual === i,
                  })),
              ];
              setSections((prev) => [
                { id: "quality", title: "Kualitas", choices: qualityChoices },
                ...prev.filter((s) => s.id === "text"),
              ]);
              setQualityLabel(
                manual === -1
                  ? "Auto"
                  : hls.levels[manual]?.height
                    ? `${hls.levels[manual].height}p`
                    : "Auto",
              );
            };

            hls.on(HlsCtor.Events.MANIFEST_PARSED, () => {
              if (disposed) return;
              setReady(true);
              sync();
              video.play().catch(() => {});
            });
            hls.on(HlsCtor.Events.LEVEL_SWITCHED, sync);
            hls.on(HlsCtor.Events.LEVELS_UPDATED, sync);
            hls.on(HlsCtor.Events.ERROR, (_e, data) => {
              if (disposed || !data.fatal) return;
              if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR) {
                hls.recoverMediaError();
                return;
              }
              fail(`Stream HLS gagal (${data.details}).`);
            });

            (hls as unknown as { _selectQuality?: (k: string) => void })._selectQuality = (
              key: string,
            ) => {
              hls.currentLevel = key === "auto" ? -1 : Number(key);
              sync();
            };
          } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
            video.src = src;
            video.addEventListener("loadedmetadata", () => {
              if (!disposed) {
                setReady(true);
                video.play().catch(() => {});
              }
            });
          } else {
            fail("Browser ini tidak mendukung pemutaran HLS.");
          }
        } catch {
          fail("Gagal memuat pemutar video.");
        }
      })();
    } else if (kind === "mp4") {
      video.src = src;
      const onMeta = () => {
        if (disposed) return;
        setReady(true);
        video.play().catch(() => {});
      };
      const onErr = () => fail("Video tidak dapat diputar.");
      video.addEventListener("loadedmetadata", onMeta);
      video.addEventListener("error", onErr);
    } else {
      (async () => {
        try {
          const mod = await import("shaka-player");
          if (disposed) return;
          const shakaLib = mod.default;
          shakaLib.polyfill.installAll();
          if (!shakaLib.Player.isBrowserSupported()) {
            fail("Browser ini tidak mendukung DASH/DRM.");
            return;
          }
          const player = new shakaLib.Player();
          await player.attach(video);
          if (disposed) return;
          shakaRef.current = player;

          const drm: {
            clearKeys?: Record<string, string>;
            servers?: Record<string, string>;
            preferredKeySystems?: string[];
            parseInbandPsshEnabled?: boolean;
          } = { parseInbandPsshEnabled: true };
          if (dash?.clearKeys && Object.keys(dash.clearKeys).length > 0) {
            drm.clearKeys = dash.clearKeys;
          }
          const keySystem = dash?.drmType ? LICENSE_KEY_SYSTEM[dash.drmType] : undefined;
          if (dash?.licenseUrl && keySystem) {
            const abs = /^https?:\/\//i.test(dash.licenseUrl)
              ? dash.licenseUrl
              : `${window.location.origin}${dash.licenseUrl}`;
            drm.servers = { [keySystem]: abs };
            drm.preferredKeySystems = [keySystem];
          }
          player.configure({ drm } as unknown as shaka.extern.PlayerConfiguration);
          player.configure({
            streaming: {
              bufferingGoal: 30,
              rebufferingGoal: 2,
              retryParameters: { maxAttempts: 2, baseDelay: 400, timeout: 12_000 },
            },
          });
          player.configure({
            manifest: {
              retryParameters: { maxAttempts: 2, baseDelay: 400, timeout: 12_000 },
            },
          });

          let indoPicked = false;
          const sync = () => {
            if (disposed) return;
            const abr = player.getConfiguration().abr.enabled;
            const variants = player.getVariantTracks();
            const byHeight = new Map<number, shaka.extern.Track>();
            for (const t of variants) {
              if (!t.height) continue;
              const prev = byHeight.get(t.height);
              if (!prev || (t.bandwidth ?? 0) > (prev.bandwidth ?? 0)) byHeight.set(t.height, t);
            }
            const qualityChoices: Choice[] = [
              { key: "auto", label: "Auto", active: abr },
              ...[...byHeight.entries()]
                .sort((a, b) => b[0] - a[0])
                .map(([h, t]) => ({
                  key: `h:${h}`,
                  label: `${h}p`,
                  active: !abr && t.active,
                })),
            ];
            const textTracks = player.getTextTracks();
            if (!indoPicked && !textTracks.some((t) => t.active)) {
              const indo = textTracks.find((t) => isIndonesian(t.language, t.label));
              if (indo) {
                indoPicked = true;
                try {
                  player.selectTextTrack(indo);
                } catch {
                  /* ignore */
                }
              }
            }
            const active = textTracks.find((t) => t.active);
            const textChoices: Choice[] = [
              { key: "off", label: "Nonaktif", active: !active },
              ...textTracks.map((t, i) => ({
                key: `t:${i}`,
                label: t.label?.trim() || t.language || `Subtitle ${i + 1}`,
                active: Boolean(t.active),
              })),
            ];
            setSections([
              { id: "quality", title: "Kualitas", choices: qualityChoices },
              ...(textTracks.length
                ? [{ id: "text" as const, title: "Subtitle", choices: textChoices }]
                : []),
            ]);
            setQualityLabel(
              abr
                ? "Auto"
                : `${variants.find((t) => t.active)?.height ?? ""}p`.replace("p", "p") ||
                    "Auto",
            );
          };

          for (const ev of [
            "trackschanged",
            "variantchanged",
            "textchanged",
            "audiotrackchanged",
          ]) {
            player.addEventListener(ev, sync);
          }

          if (dash?.proxyPrefix) {
            const prefix = `${window.location.origin}${dash.proxyPrefix}`;
            const base = dash.originalUrl ?? src;
            const net = player.getNetworkingEngine();
            net?.registerRequestFilter((_type, request) => {
              request.uris = request.uris.map((uri) => {
                let abs = uri;
                if (!/^https?:\/\//i.test(abs)) {
                  try {
                    abs = new URL(abs, base).href;
                  } catch {
                    return uri;
                  }
                }
                if (abs.includes("/api/proxy-live")) return abs;
                if (!/^https?:\/\//i.test(abs)) return abs;
                return `${prefix}${encodeURIComponent(abs)}`;
              });
            });
            net?.registerResponseFilter((type, response) => {
              if (type === shakaLib.net.NetworkingEngine.RequestType.MANIFEST && dash.originalUrl) {
                response.uri = dash.originalUrl;
                response.originalUri = dash.originalUrl;
              }
            });
          }

          player.addEventListener("error", (event: Event) => {
            if (disposed) return;
            const detail = (event as unknown as { detail?: { severity?: number; message?: string } })
              .detail;
            if (detail?.severity === 1) return;
            fail(detail?.message || "Gagal memutar stream DASH.");
          });

          const loadUrl = dash?.originalUrl ?? src;
          const abs = /^https?:\/\//i.test(loadUrl)
            ? loadUrl
            : `${window.location.origin}${loadUrl}`;
          await player.load(abs);
          if (disposed) return;
          sync();
          setReady(true);
          video.play().catch(() => {});

          (player as unknown as { _selectTrack?: (s: string, k: string) => void })._selectTrack = (
            section: string,
            key: string,
          ) => {
            if (section === "quality") {
              if (key === "auto") {
                player.configure({ abr: { enabled: true } });
              } else {
                const h = Number(key.replace("h:", ""));
                const target = player.getVariantTracks().find((t) => t.height === h);
                if (target) {
                  player.configure({ abr: { enabled: false } });
                  player.selectVariantTrack(target, true);
                }
              }
            } else if (section === "text") {
              if (key === "off") player.selectTextTrack(null);
              else {
                const idx = Number(key.replace("t:", ""));
                const t = player.getTextTracks()[idx];
                if (t) player.selectTextTrack(t);
              }
            }
            sync();
          };
        } catch (e) {
          fail(e instanceof Error ? e.message : "Gagal memuat stream DASH/DRM.");
        }
      })();
    }

    return () => {
      disposed = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (shakaRef.current) {
        shakaRef.current.destroy();
        shakaRef.current = null;
      }
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [kind, src, dash, attempt]);

  /* ---------------- subtitle tracks for HLS ---------------- */
  useEffect(() => {
    const video = videoRef.current;
    if (!video || kind !== "hls") return;
    for (const el of Array.from(video.querySelectorAll("track"))) el.remove();

    const indo = subtitles.findIndex((s) => isIndonesian(s.lang, s.label));
    const label = (i: number) => subtitles[i]?.label || subtitles[i]?.lang || "";
    subLabelRef.current = indo >= 0 ? label(indo) : "";

    /* Browser/hls.js kadang menyalakan beberapa track sekaligus -> teks dobel.
       Paksa tepat satu track (atau nol) yang tampil. */
    const applyModes = () => {
      let shown = false;
      for (const t of Array.from(video.textTracks)) {
        if (t.kind !== "subtitles") continue;
        const on =
          !shown && Boolean(subLabelRef.current) && t.label === subLabelRef.current;
        if (on) shown = true;
        const mode = on ? "showing" : "disabled";
        if (t.mode !== mode) t.mode = mode;
      }
    };

    subtitles.forEach((sub, i) => {
      const tr = document.createElement("track");
      tr.kind = "subtitles";
      tr.label = sub.label || sub.lang;
      tr.srclang = sub.lang || "id";
      tr.src = `/api/subtitle?url=${encodeURIComponent(sub.url)}`;
      tr.default = i === indo;
      tr.addEventListener("load", applyModes);
      tr.addEventListener("cuechange", applyModes);
      video.appendChild(tr);
    });
    applyModes();

    video.textTracks.addEventListener("change", applyModes);
    video.textTracks.addEventListener("addtrack", applyModes);
    const timer = setInterval(applyModes, 1000);

    if (subtitles.length) {
      setSections((prev) => [
        ...prev.filter((s) => s.id === "quality"),
        {
          id: "text",
          title: "Subtitle",
          choices: [
            { key: "off", label: "Nonaktif", active: indo < 0 },
            ...subtitles.map((s, i) => ({
              key: `hls:${i}`,
              label: s.label || s.lang,
              active: i === indo,
            })),
          ],
        },
      ]);
    }

    return () => {
      clearInterval(timer);
      video.textTracks.removeEventListener("change", applyModes);
      video.textTracks.removeEventListener("addtrack", applyModes);
    };
  }, [subtitles, kind]);

  /* ---------------- media events ---------------- */
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => {
      setCurrent(v.currentTime);
      setDuration(Number.isFinite(v.duration) ? v.duration : 0);
      try {
        setBuffered(v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0);
      } catch {
        /* noop */
      }
    };
    const onPlay = () => {
      setPlaying(true);
      showControls();
    };
    const onPause = () => {
      setPlaying(false);
      setControlsOn(true);
    };
    const onEnd = () => onEnded?.();
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("ended", onEnd);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("ended", onEnd);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [showControls, onEnded]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = volume;
    v.muted = muted;
  }, [volume, muted]);

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      const v = videoRef.current;
      if (!v) return;
      if (e.key === " " || e.key === "k") {
        e.preventDefault();
        v.paused ? v.play().catch(() => {}) : v.pause();
      } else if (e.key === "ArrowLeft") {
        v.currentTime = Math.max(0, v.currentTime - 10);
        showControls();
      } else if (e.key === "ArrowRight") {
        v.currentTime = Math.min(v.duration || 0, v.currentTime + 10);
        showControls();
      } else if (e.key === "m") {
        setMuted((m) => !m);
      } else if (e.key === "f") {
        toggleFullscreen();
      } else if (e.key === "Escape") {
        if (!document.fullscreenElement) onBack?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onBack, showControls]);

  const toggleFullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen().catch(() => {});
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const skip = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
    showControls();
  };

  const seekTo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const pct = Number(e.target.value) / 1000;
    if (Number.isFinite(v.duration) && v.duration > 0) {
      v.currentTime = pct * v.duration;
      setCurrent(v.currentTime);
    }
  };

  const handleChoice = (section: string, key: string) => {
    if (kind === "hls") {
      const hls = hlsRef.current as unknown as { _selectQuality?: (k: string) => void } | null;
      if (section === "quality") hls?._selectQuality?.(key);
      else if (section === "text") {
        const v = videoRef.current;
        if (!v) return;
        const idx = Number(key.replace("hls:", ""));
        const label =
          key === "off" ? "" : subtitles[idx]?.label || subtitles[idx]?.lang || "";
        subLabelRef.current = label;
        for (const t of Array.from(v.textTracks)) {
          if (t.kind !== "subtitles") continue;
          t.mode = label && t.label === label ? "showing" : "disabled";
        }
        setSections((prev) =>
          prev.map((s) =>
            s.id === "text"
              ? { ...s, choices: s.choices.map((c) => ({ ...c, active: c.key === key })) }
              : s,
          ),
        );
      }
    } else {
      const p = shakaRef.current as unknown as {
        _selectTrack?: (s: string, k: string) => void;
      } | null;
      p?._selectTrack?.(section, key);
    }
    if (section === "quality") {
      const sec = sections.find((s) => s.id === "quality");
      const label = sec?.choices.find((c) => c.key === key)?.label;
      if (label) setQualityLabel(label);
    }
    setMenuOpen(false);
    showControls();
  };

  const progressPct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  const bufferPct = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;

  return (
    <div
      ref={shellRef}
      className={
        embedded
          ? "relative w-full h-full bg-black overflow-hidden select-none"
          : "fixed inset-0 z-[70] bg-black select-none"
      }
      style={{ cursor: controlsOn ? "auto" : "none" }}
      onMouseMove={showControls}
      onTouchStart={showControls}
      onClick={showControls}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-contain"
        playsInline
        autoPlay
        poster={poster}
      />
      <style>{`
        video::cue {
          color: #fff;
          background: transparent;
          background-color: transparent;
          font-weight: 700;
          line-height: 1.35;
          -webkit-text-stroke: 1px rgba(0, 0, 0, 0.65);
          text-shadow:
            1px 1px 2px #000, -1px 1px 2px #000, 1px -1px 2px #000, -1px -1px 2px #000,
            1px 0 2px #000, -1px 0 2px #000, 0 1px 2px #000, 0 -1px 2px #000,
            0 3px 8px rgba(0, 0, 0, 0.85);
        }
        video::cue-region {
          background: transparent;
        }
      `}</style>

      {/* loading & error */}
      {!ready && !error && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 pointer-events-none">
          <div className="w-12 h-12 rounded-full border-2 border-white/15 border-t-[#9D4EDD] animate-spin" />
          <p className="text-sm font-semibold text-white/70">Menyiapkan stream…</p>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070F]/90 px-6">
          <div
            className="w-full max-w-[420px] rounded-2xl p-8 text-center"
            style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.12)" }}
          >
            <p className="font-display text-xl font-bold mb-2">Tidak bisa memutar</p>
            <p className="text-sm mb-6" style={{ color: "#A0AEC0" }}>
              {error}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => onBack?.()}
                className="flex-1 h-12 rounded-xl font-semibold text-sm"
                style={{ background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.15)" }}
              >
                Kembali
              </button>
              <button
                onClick={() => {
                  setAttempt((a) => a + 1);
                  onRetry?.();
                }}
                className="flex-1 h-12 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                style={{ background: "linear-gradient(135deg,#7B2CBF,#9D4EDD)" }}
              >
                <IconRefresh className="w-4 h-4" /> Coba lagi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* top overlay */}
      <div
        className={`absolute top-0 inset-x-0 z-20 flex items-center gap-3 px-4 lg:px-6 pt-3 pb-8 transition-opacity duration-300 ${controlsOn ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        style={{ background: "linear-gradient(to bottom, rgba(5,7,15,.72), transparent)" }}
      >
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Kembali"
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
            style={{ background: "rgba(5,7,15,.5)", border: "1px solid rgba(255,255,255,.12)" }}
          >
            <IconArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <p className="font-semibold text-[15px] leading-tight truncate">{title}</p>
          {meta && <p className="text-[12px] truncate" style={{ color: "#A0AEC0" }}>{meta}</p>}
        </div>
        {serverLabel && (
          <span
            className="ml-auto shrink-0 flex items-center gap-2 px-3.5 h-9 rounded-full text-[13px] font-semibold"
            style={{ background: "#171B2A", border: "1px solid rgba(255,255,255,.1)" }}
          >
            {live && <span className="live-dot" />}
            {serverLabel}
          </span>
        )}
      </div>

      {/* center controls */}
      <div
        className={`absolute inset-0 z-10 flex items-center justify-center gap-8 lg:gap-12 pointer-events-none transition-opacity duration-300 ${controlsOn ? "opacity-100" : "opacity-0"}`}
      >
        <button
          onClick={() => skip(-10)}
          aria-label="Mundur 10 detik"
          className="pointer-events-auto w-14 h-14 lg:w-16 lg:h-16 rounded-full flex items-center justify-center"
          style={{ background: "rgba(5,7,15,.5)" }}
        >
          <IconBack10 className="w-8 h-8 lg:w-10 lg:h-10" />
        </button>
        <button
          onClick={togglePlay}
          aria-label="Putar"
          className="pointer-events-auto w-20 h-20 lg:w-[88px] lg:h-[88px] rounded-full flex items-center justify-center"
          style={{ background: "#7B2CBF", boxShadow: "0 0 32px rgba(123,44,191,.6)" }}
        >
          {playing ? <IconPause className="w-9 h-9" /> : <IconPlay className="w-9 h-9 lg:w-10 lg:h-10" />}
        </button>
        <button
          onClick={() => skip(10)}
          aria-label="Maju 10 detik"
          className="pointer-events-auto w-14 h-14 lg:w-16 lg:h-16 rounded-full flex items-center justify-center"
          style={{ background: "rgba(5,7,15,.5)" }}
        >
          <IconForward10 className="w-8 h-8 lg:w-10 lg:h-10" />
        </button>
      </div>

      {/* bottom bar */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 px-4 lg:px-6 pb-4 transition-opacity duration-300 ${controlsOn ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        style={{
          background: "linear-gradient(to top, rgba(5,7,15,.95), rgba(5,7,15,.55) 55%, transparent)",
          paddingBottom: "max(16px, env(safe-area-inset-bottom, 16px))",
        }}
      >
        {/* progress */}
        <div className="relative h-5 flex items-center mb-2">
          <div className="absolute inset-x-0 h-1 rounded-full" style={{ background: "rgba(255,255,255,.2)" }}>
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${bufferPct}%`, background: "rgba(255,255,255,.35)" }} />
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${progressPct}%`, background: "#9D4EDD" }} />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white"
              style={{ left: `calc(${progressPct}% - 7px)`, boxShadow: "0 0 8px rgba(157,78,221,.8)" }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round((current / (duration || 1)) * 1000)}
            onChange={seekTo}
            aria-label="Posisi video"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <button onClick={togglePlay} className="w-11 h-11 rounded-full flex items-center justify-center" aria-label="Putar">
            {playing ? <IconPause className="w-5 h-5" /> : <IconPlay className="w-5 h-5" />}
          </button>
          {onNext && (
            <button onClick={onNext} className="w-11 h-11 rounded-full flex items-center justify-center" aria-label="Episode berikutnya">
              <IconChevronRight className="w-5 h-5" />
            </button>
          )}
          <button
            onClick={() => setMuted((m) => !m)}
            className="w-11 h-11 rounded-full flex items-center justify-center"
            aria-label="Volume"
          >
            {muted || volume === 0 ? <IconMute className="w-5 h-5" /> : <IconVolume className="w-5 h-5" />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : Math.round(volume * 100)}
            onChange={(e) => {
              const val = Number(e.target.value) / 100;
              setVolume(val);
              setMuted(val === 0);
            }}
            aria-label="Tingkat volume"
            className="hidden sm:block w-20 lg:w-24 accent-[#9D4EDD] cursor-pointer"
          />
          <span className="text-[12px] sm:text-[14px] font-medium tabular-nums ml-1" style={{ color: "rgba(255,255,255,.9)" }}>
            {live ? "LIVE" : `${fmt(current)} / ${fmt(duration)}`}
          </span>

          <div className="ml-auto flex items-center gap-1 sm:gap-2 relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className={`w-11 h-11 rounded-full flex items-center justify-center ${menuOpen ? "text-[#C9A0FF]" : ""}`}
              aria-label="Subtitle"
            >
              <IconSubtitles className="w-5 h-5" />
            </button>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="h-8 px-3 rounded-lg text-[13px] font-semibold"
              style={{ background: "#171B2A", border: "1px solid rgba(255,255,255,.1)" }}
            >
              {qualityLabel}
            </button>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="w-11 h-11 rounded-full flex items-center justify-center"
              aria-label="Pengaturan"
            >
              <IconSettings className="w-5 h-5" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="w-11 h-11 rounded-full flex items-center justify-center"
              aria-label="Layar penuh"
            >
              {fullscreen ? <IconExitFullscreen className="w-5 h-5" /> : <IconFullscreen className="w-5 h-5" />}
            </button>

            {menuOpen && (
              <div
                className="absolute bottom-14 right-0 w-64 rounded-2xl p-2 z-30 max-h-[60vh] overflow-y-auto"
                style={{ background: "rgba(16,19,31,.98)", border: "1px solid rgba(255,255,255,.12)", backdropFilter: "blur(20px)" }}
              >
                {sections.length === 0 && (
                  <p className="px-3 py-3 text-[13px]" style={{ color: "#A0AEC0" }}>
                    Belum ada pilihan track.
                  </p>
                )}
                {sections.map((sec) => (
                  <div key={sec.id} className="mb-1">
                    <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-widest" style={{ color: "#C9A0FF" }}>
                      {sec.title.toUpperCase()}
                    </p>
                    {sec.choices.map((c) => (
                      <button
                        key={c.key}
                        onClick={() => handleChoice(sec.id, c.key)}
                        className="w-full flex items-center gap-2 h-10 px-3 rounded-lg text-[13.5px] text-left"
                        style={{ background: c.active ? "#171B2A" : "transparent", color: c.active ? "#fff" : "#A0AEC0" }}
                      >
                        <span className="flex-1 truncate">{c.label}</span>
                        {c.active && <span style={{ color: "#C9A0FF" }}>✓</span>}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
