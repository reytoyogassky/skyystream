"use client";

import Link from "next/link";
import { SiteChrome } from "@/components/site-chrome";
import { useLibrary } from "@/components/library-provider";

export default function AccountPage() {
  const { list, history, ready } = useLibrary();

  return (
    <SiteChrome>
      <div className="px-4 lg:px-12 pt-7">
        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold mb-6">Akun</h1>

        <div className="flex flex-col lg:flex-row gap-6">
          <div
            className="lg:w-[340px] shrink-0 rounded-2xl p-7 text-center"
            style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}
          >
            <div
              className="w-[88px] h-[88px] rounded-full mx-auto mb-4 flex items-center justify-center font-display font-bold text-3xl"
              style={{ background: "linear-gradient(135deg,#7B2CBF,#9D4EDD)", boxShadow: "0 0 28px rgba(123,44,191,.45)" }}
            >
              R
            </div>
            <p className="font-semibold text-[17px]">Nama pengguna</p>
            <p className="text-sm mt-0.5" style={{ color: "#A0AEC0" }}>nama@email.com</p>
            <button
              className="mt-5 w-full h-12 rounded-xl text-sm font-semibold"
              style={{ background: "#171B2A", border: "1px solid rgba(255,255,255,.1)" }}
            >
              Ubah profil
            </button>
            <Link
              href="/masuk"
              className="mt-2.5 w-full h-12 rounded-xl text-sm font-bold flex items-center justify-center"
              style={{ background: "linear-gradient(135deg,#7B2CBF,#9D4EDD)" }}
            >
              Masuk
            </Link>
          </div>

          <div className="flex-1 min-w-0">
            <div className="grid grid-cols-3 gap-3 lg:gap-4 mb-6">
              <Stat label="Jam menonton" value={ready ? String(Math.max(0, history.length)) : "—"} />
              <Stat label="Daftar Saya" value={ready ? String(list.length) : "—"} />
              <Stat label="Channel favorit" value="0" />
            </div>

            <div className="rounded-2xl px-5 lg:px-6" style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}>
              <Row label="Profil" value="Nama pengguna" />
              <Row label="Bahasa subtitle" value="Indonesia" />
              <Row label="Kualitas default" value="Otomatis" />
              <Link href="/daftar" className="flex items-center justify-between py-4" style={{ borderBottom: "1px solid rgba(255,255,255,.1)" }}>
                <span className="text-[14.5px] font-medium">Riwayat tontonan</span>
                <span className="text-sm" style={{ color: "#C9A0FF" }}>Lihat</span>
              </Link>
              <Row label="Versi" value="1.0.0" last />
            </div>
          </div>
        </div>
      </div>
    </SiteChrome>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl p-4 lg:p-5" style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}>
      <p className="text-[11.5px] lg:text-[13px]" style={{ color: "#A0AEC0" }}>{label}</p>
      <p className="font-display font-bold text-2xl lg:text-3xl mt-1">{value}</p>
    </div>
  );
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div
      className="flex items-center justify-between py-4"
      style={{ borderBottom: last ? "none" : "1px solid rgba(255,255,255,.1)" }}
    >
      <span className="text-[14.5px] font-medium">{label}</span>
      <span className="text-sm" style={{ color: "#A0AEC0" }}>{value}</span>
    </div>
  );
}
