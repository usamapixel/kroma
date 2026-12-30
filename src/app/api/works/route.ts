import { NextResponse, type NextRequest } from "next/server";
import { getMediaRepository } from "@/lib/repositories";

const MAX_SLUGS = 200;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("slugs");
  if (!raw || !raw.trim()) {
    return NextResponse.json({ items: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length > MAX_SLUGS) {
    return NextResponse.json(
      { error: `Too many slugs requested (max ${MAX_SLUGS}).` },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const invalid = parts.find((slug) => slug.length > 160 || !SLUG_PATTERN.test(slug));
  if (invalid) {
    return NextResponse.json(
      { error: "Invalid slug parameter." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const items = await getMediaRepository().getWorksBySlugs(parts);
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
