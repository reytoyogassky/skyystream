"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";
import {
  IconSearch,
  IconMenu,
  IconClose,
  IconHome,
  IconFilm,
  IconTv,
  IconBookmark,
  IconUser,
} from "@/components/icons";

const BOTTOM = [
  { href: "/", label: "Beranda", Icon: IconHome },
  { href: "/jelajahi", label: "Film", Icon: IconFilm },
  { href: "/tv", label: "TV Live", Icon: IconTv },
  { href: "/daftar", label: "Daftar", Icon: IconBookmark },
  { href: "/akun", label: "Akun", Icon: IconUser },
];

const MENU = [
  { href: "/", label: "Beranda" },
  { href: "/jelajahi", label: "Jelajahi" },
  { href: "/network", label: "Network" },
  { href: "/daftar", label: "Daftar Saya" },
  { href: "/tv", label: "TV Live", live: true },
];

export function MobileHeader({ overlay = false }: { overlay?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header
        className="sticky top-0 z-50 flex items-center gap-2 px-4 py-2.5"
        style={{
          background: overlay ? "transparent" : "rgba(5,7,15,0.82)",
          backdropFilter: overlay ? "none" : "blur(12px)",
          borderBottom: overlay ? "none" : "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <div className="mr-auto">
          <Logo height={27} />
        </div>
        <Link
          href="/pencarian"
          aria-label="Cari"
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{ border: "1px solid rgba(255,255,255,.15)", background: "rgba(255,255,255,.05)" }}
        >
          <IconSearch className="w-5 h-5" />
        </Link>
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Buka menu"
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{ border: "1px solid rgba(255,255,255,.15)", background: "rgba(255,255,255,.05)" }}
        >
          <IconMenu className="w-5 h-5" />
        </button>
      </header>
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
    </>
  );
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/pencarian?q=${encodeURIComponent(query.trim())}`);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col fade-in"
      style={{ background: "rgba(5,7,15,0.97)", backdropFilter: "blur(16px)" }}
    >
      <header className="flex items-center px-4 py-2.5">
        <div className="mr-auto">
          <Logo height={27} />
        </div>
        <button
          onClick={onClose}
          aria-label="Tutup menu"
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{ border: "1px solid rgba(255,255,255,.15)", background: "rgba(255,255,255,.05)" }}
        >
          <IconClose className="w-5 h-5" />
        </button>
      </header>
      <div className="px-6 py-4 flex flex-col gap-4" style={{ borderTop: "1px solid rgba(255,255,255,.08)" }}>
        <form
          onSubmit={submit}
          className="flex items-center gap-3 h-12 px-5 rounded-2xl text-[15px]"
          style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)", color: "rgba(255,255,255,.6)" }}
        >
          <IconSearch className="w-4 h-4" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari film, series, channel"
            className="bg-transparent outline-none flex-1 text-white placeholder:text-[#718096]"
          />
        </form>
        <nav className="flex flex-col gap-2">
          {MENU.map((m) => {
            const active = m.href === "/" ? pathname === "/" : pathname.startsWith(m.href);
            return (
              <Link
                key={m.href}
                href={m.href}
                onClick={onClose}
                className="flex items-center gap-2.5 px-5 py-4 rounded-2xl text-base font-semibold"
                style={
                  active
                    ? {
                        color: "#fff",
                        border: "1px solid rgba(157,78,221,.2)",
                        background: "linear-gradient(135deg, rgba(123,44,191,.2), rgba(157,78,221,.2))",
                      }
                    : { color: "#A0AEC0", border: "1px solid transparent" }
                }
              >
                {m.live && <span className="live-dot" />}
                {m.label}
              </Link>
            );
          })}
          <Link
            href="/masuk"
            onClick={onClose}
            className="mt-4 flex items-center justify-center h-14 rounded-2xl text-base font-bold"
            style={{ background: "linear-gradient(135deg,#7B2CBF 0%,#9D4EDD 100%)", boxShadow: "0 4px 16px rgba(123,44,191,.4)" }}
          >
            Masuk
          </Link>
        </nav>
      </div>
    </div>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex lg:hidden"
      aria-label="Navigasi utama"
      style={{
        background: "rgba(16,19,31,.92)",
        backdropFilter: "blur(22px)",
        borderTop: "1px solid rgba(255,255,255,.1)",
        padding: "8px 8px calc(8px + env(safe-area-inset-bottom,0px))",
      }}
    >
      {BOTTOM.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="flex-1 flex flex-col items-center gap-1 justify-center min-h-[52px] text-[11px] font-medium"
            style={{ color: active ? "#fff" : "#A0AEC0" }}
          >
            <Icon className="w-[22px] h-[22px]" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
