import { NextRequest, NextResponse } from "next/server";
import { getMovieStream, getTvStream } from "@/lib/film/idlix";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const renew = req.nextUrl.searchParams.get("renew") === "1";
    const episodeId = req.nextUrl.searchParams.get("episodeId") ?? undefined;
    const isTv = req.nextUrl.searchParams.get("type") === "tv";

    const stream = isTv
      ? await getTvStream(slug, renew, episodeId)
      : await getMovieStream(slug, renew);
    return NextResponse.json(stream);
  } catch (err) {
    const e = err as Error & { code?: string };
    const status =
      e.code === "verification_required" || e.code === "login_required" ? 403 : 502;
    return NextResponse.json(
      { error: e.message, code: e.code ?? "stream_failed" },
      { status }
    );
  }
}
