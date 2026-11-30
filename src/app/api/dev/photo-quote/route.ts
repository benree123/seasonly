import { NextResponse } from "next/server";
import { assessPhoto } from "@/lib/photoQuote";

// Development only: runs the AI photo quote on two sample photos so we can check the results.
export async function GET() {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ ok: true });
  const samples = [
    { season: "winter" as const, photoUrl: "https://images.unsplash.com/photo-1583381707695-676570b40d38?w=1200&q=70" },
    { season: "summer" as const, photoUrl: "https://images.unsplash.com/photo-1773427635639-ae852705e4a0?w=1200&q=70" },
  ];
  const results = await Promise.all(
    samples.map(async (s) => {
      try {
        return { season: s.season, result: await assessPhoto(s) };
      } catch (error) {
        return { season: s.season, error: (error as Error).message };
      }
    })
  );
  return NextResponse.json(results);
}
