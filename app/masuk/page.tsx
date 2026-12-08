"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || password.length < 6) {
      setError("Masukkan email valid dan kata sandi minimal 6 karakter.");
      return;
    }
    setError("");
    // Autentikasi server belum tersedia; lanjut ke halaman akun.
    router.push("/akun");
  };

  return (
    <div className="min-h-screen" style={{ background: "#05070F" }}>
      <header className="flex items-center h-[72px] px-4 lg:px-12">
        <Link href="/">
          <Logo height={30} />
        </Link>
        <Link href="/" className="ml-auto text-sm font-semibold" style={{ color: "#A0AEC0" }}>
          Kembali ke beranda
        </Link>
      </header>

      <div
        className="w-[calc(100%-32px)] max-w-[440px] mx-auto mt-8 lg:mt-20 rounded-2xl p-7 lg:p-8"
        style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}
      >
        <h1 className="font-display text-[28px] font-bold leading-tight">
          {mode === "masuk" ? "Masuk" : "Daftar"}
        </h1>

        <div className="flex rounded-full p-1 my-5" style={{ background: "#10131F", border: "1px solid rgba(255,255,255,.1)" }}>
          {(["masuk", "daftar"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className="flex-1 h-9 rounded-full text-[14px] font-semibold capitalize"
              style={{ background: mode === m ? "#7B2CBF" : "transparent", color: mode === m ? "#fff" : "#A0AEC0" }}
            >
              {m}
            </button>
          ))}
        </div>

        <form onSubmit={submit}>
          <label htmlFor="email" className="block text-sm font-medium mb-1.5 mt-4" style={{ color: "#A0AEC0" }}>
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className="w-full h-12 px-4 rounded-xl text-[15px] outline-none"
            style={{ background: "#0B0E18", border: "1px solid rgba(255,255,255,.1)", color: "#fff" }}
          />

          <label htmlFor="password" className="block text-sm font-medium mb-1.5 mt-4" style={{ color: "#A0AEC0" }}>
            Kata sandi
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            className="w-full h-12 px-4 rounded-xl text-[15px] outline-none"
            style={{ background: "#0B0E18", border: "1px solid rgba(255,255,255,.1)", color: "#fff" }}
          />

          {error && <p className="text-[13px] mt-3" style={{ color: "#FF8AA0" }}>{error}</p>}

          <button
            type="submit"
            className="w-full h-12 rounded-xl text-[15px] font-bold mt-6"
            style={{ background: "linear-gradient(135deg,#7B2CBF,#9D4EDD)", boxShadow: "0 8px 24px rgba(123,44,191,.35)" }}
          >
            {mode === "masuk" ? "Masuk" : "Buat akun"}
          </button>
        </form>

        <p className="text-center text-sm mt-4" style={{ color: "#A0AEC0" }}>
          Lupa kata sandi?
        </p>
        <p className="text-center text-[12px] mt-6 leading-relaxed" style={{ color: "#718096" }}>
          Dengan masuk kamu menyetujui Ketentuan Layanan dan Kebijakan Privasi SkyyStream.
        </p>
      </div>
    </div>
  );
}
