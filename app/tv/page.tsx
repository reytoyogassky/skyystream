import TvClient from "@/components/tv/TvClient";
import { getChannels } from "@/lib/live/channels";
import type { ChannelsPayload } from "@/lib/live/types";
import "./tv.css";

export const dynamic = "force-dynamic";

export default async function Page() {
  let data: ChannelsPayload | null = null;
  let error = "";

  try {
    data = await getChannels();
  } catch {
    error = "Gagal mengambil playlist dari server. Periksa koneksi lalu coba lagi.";
  }

  return <TvClient initialData={data} initialError={error} />;
}
