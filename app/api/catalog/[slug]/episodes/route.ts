import { NextResponse } from "next/server";
import { catalogEpisodes } from "@/lib/film/catalog";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const seasons = await catalogEpisodes(slug);

    return NextResponse.json({ ok: true, seasons });
  } catch (err) {
    return NextResponse.json(
      { ok: false, seasons: [], error: (err as Error).message },
      { status: 502 }
    );
  }
}
