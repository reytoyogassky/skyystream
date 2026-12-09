"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { IconSearch, IconUser } from "@/components/icons";

const LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/jelajahi", label: "Jelajahi" },
  { href: "/network", label: "Network" },
  { href: "/daftar", label: "Daftar Saya" },
  { href: "/tv", label: "TV Live", live: true },
];

export function DesktopHeader({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) router.push(`/pencarian?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="sticky top-0 z-50 h-[78px] lg:h-[84px] px-3 lg:px-6 pt-3 pb-2 pointer-events-none">
      <div
        className={`pointer-events-auto flex flex-col justify-center h-full transition-all duration-300 ${
          scrolled
            ? "-mx-3 lg:-mx-6 -mt-3 -mb-2 max-w-none rounded-none h-[calc(100%+20px)]"
            : "mx-auto max-w-[1560px] rounded-[22px]"
        }`}
        style={{
          background: scrolled
            ? "rgba(8,10,18,0.9)"
            : overlay
              ? "rgba(10,12,22,0.4)"
              : "rgba(10,12,22,0.68)",
          border: scrolled ? "none" : "1px solid rgba(255,255,255,0.1)",
          borderBottom: scrolled
            ? "1px solid rgba(255,255,255,0.08)"
            : undefined,
          backdropFilter: "blur(20px) saturate(160%)",
          WebkitBackdropFilter: "blur(20px) saturate(160%)",
          boxShadow: scrolled
            ? "0 18px 44px -22px rgba(0,0,0,0.9)"
            : overlay
              ? "0 12px 34px -20px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)"
              : "0 14px 36px -20px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.07)",
        }}
      >
        <div className="hidden lg:flex items-center gap-6 h-[64px] pl-6 pr-3">
          <Logo height={28} />
          <nav aria-label="Menu utama" className="flex gap-1.5">
            {LINKS.map((l) => {
              const active = isActive(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className="flex items-center gap-2 h-[40px] px-4 rounded-full text-[13.5px] font-semibold whitespace-nowrap transition"
                  style={
                    active
                      ? {
                          background:
                            "linear-gradient(135deg, rgba(123,44,191,.32), rgba(157,78,221,.32))",
                          border: "1px solid rgba(157,78,221,.35)",
                          color: "#fff",
                          boxShadow: "0 0 22px rgba(123,44,191,.35)",
                        }
                      : { border: "1px solid transparent", color: "#A0AEC0" }
                  }
                >
                  {l.live && <span className="live-dot" />}
                  {l.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2.5">
            <form
              onSubmit={submit}
              className="flex items-center gap-2.5 w-[250px] h-[40px] px-4 rounded-full"
              style={{
                background: "rgba(255,255,255,.06)",
                border: "1px solid rgba(255,255,255,.1)",
              }}
            >
              <IconSearch className="w-4 h-4 shrink-0" style={{ color: "#A0AEC0" }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari film, series…"
                className="bg-transparent outline-none text-sm flex-1 min-w-0 text-white placeholder:text-[#718096]"
              />
            </form>
            <Link
              href="/akun"
              className="w-[40px] h-[40px] rounded-full flex items-center justify-center"
              style={{
                background: "rgba(255,255,255,.06)",
                border: "1px solid rgba(255,255,255,.1)",
              }}
              aria-label="Akun"
            >
              <IconUser className="w-5 h-5" />
            </Link>
          </div>
        </div>

        {/* Compact / tablet row */}
        <div className="flex lg:hidden items-center gap-2 h-[58px] pl-4 pr-2.5">
          <Logo height={25} />
          <form
            onSubmit={submit}
            className="flex-1 flex items-center gap-2 h-9 px-3.5 rounded-full"
            style={{
              background: "rgba(255,255,255,.06)",
              border: "1px solid rgba(255,255,255,.1)",
            }}
          >
            <IconSearch className="w-4 h-4 shrink-0" style={{ color: "#A0AEC0" }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari…"
              className="bg-transparent outline-none text-sm flex-1 min-w-0 text-white placeholder:text-[#718096]"
            />
          </form>
        </div>
      </div>
    </header>
  );
}
