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
  const [scrolled, setScrolled] = useState(!overlay);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!overlay) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) router.push(`/pencarian?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header
      className="sticky top-0 z-50 transition-all duration-300"
      style={{
        background: scrolled ? "rgba(5,7,15,0.82)" : "transparent",
        borderBottom: scrolled ? "1px solid rgba(255,255,255,0.05)" : "1px solid transparent",
        backdropFilter: scrolled ? "blur(12px)" : "none",
        WebkitBackdropFilter: scrolled ? "blur(12px)" : "none",
      }}
    >
      <div className="hidden lg:flex items-center gap-8 h-[72px] px-12">
        <Logo height={30} />
        <nav aria-label="Menu utama" className="flex gap-2">
          {LINKS.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className="flex items-center gap-2 h-[42px] px-5 rounded-full text-[14px] font-semibold whitespace-nowrap transition"
                style={
                  active
                    ? {
                        background:
                          "linear-gradient(135deg, rgba(123,44,191,.25), rgba(157,78,221,.25))",
                        border: "1px solid rgba(157,78,221,.3)",
                        color: "#fff",
                        boxShadow: "0 0 24px rgba(123,44,191,.35)",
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
        <div className="ml-auto flex items-center gap-4">
          <form onSubmit={submit} className="flex items-center gap-3 w-[280px] h-[44px] px-5 rounded-2xl" style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}>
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
            className="w-[44px] h-[44px] rounded-2xl flex items-center justify-center"
            style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}
            aria-label="Akun"
          >
            <IconUser className="w-5 h-5" />
          </Link>
        </div>
      </div>

      {/* Compact / tablet row */}
      <div className="flex lg:hidden items-center gap-3 h-[60px] px-4">
        <Logo height={26} />
        <form onSubmit={submit} className="flex-1 flex items-center gap-2 h-10 px-4 rounded-xl" style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}>
          <IconSearch className="w-4 h-4 shrink-0" style={{ color: "#A0AEC0" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari…"
            className="bg-transparent outline-none text-sm flex-1 min-w-0 text-white placeholder:text-[#718096]"
          />
        </form>
      </div>
    </header>
  );
}
