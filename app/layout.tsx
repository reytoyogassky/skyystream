import type { Metadata } from "next";
import "./globals.css";
import { LibraryProvider } from "@/components/library-provider";

export const metadata: Metadata = {
  title: {
    default: "SkyyStream — Nonton Film, Series & TV Live",
    template: "%s | SkyyStream",
  },
  description:
    "Streaming film dan series subtitle Indonesia plus siaran TV Live. Kualitas tinggi, gratis, dan cepat.",
  metadataBase: new URL("https://skystream.app"),
  openGraph: {
    title: "SkyyStream",
    description: "Nonton film, series, dan TV Live dalam satu tempat.",
    type: "website",
    locale: "id_ID",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <LibraryProvider>{children}</LibraryProvider>
      </body>
    </html>
  );
}
