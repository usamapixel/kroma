import crypto from "node:crypto";
import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import { validateArtworkMetadata } from "../../src/lib/artwork-validation";

dns.setDefaultResultOrder("ipv4first");

const OUT_DIR = path.join(process.cwd(), "scripts", "artwork", "output");
const CHUNKS_DIR = path.join(OUT_DIR, "chunks");
const UA = "KROMA-Catalogue/1.0 (https://github.com/usamapixel/kroma)";

function getDims(buf: Buffer, mime: string) {
  if (mime.includes("jpeg") || mime.includes("jpg")) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const m = buf[i + 1];
      if (
        (m >= 0xc0 && m <= 0xc3) ||
        (m >= 0xc5 && m <= 0xc7) ||
        (m >= 0xc9 && m <= 0xcb) ||
        (m >= 0xcd && m <= 0xcf)
      ) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return { width: null, height: null };
}

function sqlStr(v: string | null | undefined): string {
  if (v === null || v === undefined) return "NULL";
  return `'${v.replace(/'/g, "''")}'`;
}

const overrides = [
  {
    slug: "dune-novel",
    url: "https://covers.openlibrary.org/b/id/11481354-L.jpg?default=false",
    sourceName: "Open Library",
    sourceUrl: "https://openlibrary.org/works/OL893414W",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Published book cover via Open Library",
    altText: "Dune book cover",
    objectPosition: "center",
    matchedBy: "verified:OL893414W",
  },
  {
    slug: "dune-messiah",
    url: "https://covers.openlibrary.org/b/id/14613344-L.jpg?default=false",
    sourceName: "Open Library",
    sourceUrl: "https://openlibrary.org/books/OL39432757M",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Published book cover via Open Library",
    altText: "Dune Messiah book cover",
    objectPosition: "center",
    matchedBy: "verified:OL39432757M",
  },
  {
    slug: "the-dark-forest",
    url: "https://covers.openlibrary.org/b/id/10526598-L.jpg?default=false",
    sourceName: "Open Library",
    sourceUrl: "https://openlibrary.org/works/OL16314245W",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Published book cover via Open Library",
    altText: "The Dark Forest book cover",
    objectPosition: "center",
    matchedBy: "verified:OL16314245W",
  },
  {
    slug: "the-last-of-us",
    url: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1888930/library_600x900_2x.jpg",
    sourceName: "Steam",
    sourceUrl: "https://store.steampowered.com/app/1888930/",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Official game cover art via Steam",
    altText: "The Last of Us official game cover",
    objectPosition: "center",
    matchedBy: "verified:steam:1888930",
  },
  {
    slug: "alan-wake-2",
    url: "https://image.api.playstation.com/vulcan/ap/rnd/202305/2420/fbd0dcc88b31805fc7d49f59b8e0e5d0276403cde7fb8cc8.jpg",
    sourceName: "PlayStation Store / Remedy Entertainment",
    sourceUrl: "https://www.playstation.com/en-us/games/alan-wake-2/",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Official game cover art via PlayStation Store (Remedy Entertainment)",
    altText: "Alan Wake 2 official cover art",
    objectPosition: "center",
    matchedBy: "verified:playstation_store",
  },
  {
    slug: "bloodborne",
    url: "https://image.api.playstation.com/vulcan/img/rnd/202010/2614/Sy5e8DmeKIJVjlAGraPAJYkT.png",
    sourceName: "PlayStation Store / Sony Interactive Entertainment",
    sourceUrl: "https://www.playstation.com/en-us/games/bloodborne/",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Official game cover art via PlayStation Store (FromSoftware / Sony Interactive Entertainment)",
    altText: "Bloodborne official cover art",
    objectPosition: "center",
    matchedBy: "verified:playstation_store",
  },
  {
    slug: "shadow-of-the-colossus",
    url: "https://image.api.playstation.com/vulcan/img/rnd/202010/2823/13c4K2rs7knjs7aMjTAL4mib.png",
    sourceName: "PlayStation Store / Sony Interactive Entertainment",
    sourceUrl: "https://www.playstation.com/en-us/games/shadow-of-the-colossus/",
    licenseCode: "OFFICIAL COVER",
    creditLine: "Official game cover art via PlayStation Store (Team Ico / Sony Interactive Entertainment)",
    altText: "Shadow of the Colossus official cover art",
    objectPosition: "center",
    matchedBy: "verified:playstation_store",
  },
];

async function main() {
  const manifestPath = path.join(OUT_DIR, "artwork-manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  const bySlug = new Map<string, Record<string, unknown>>();
  for (const a of manifest.verifiedAssets) bySlug.set(a.slug, a);
  const missingBySlug = new Map<string, Record<string, unknown>>();
  for (const m of manifest.missingWorks) missingBySlug.set(m.slug, m);

  for (const ov of overrides) {
    const val = validateArtworkMetadata({
      url: ov.url,
      altText: ov.altText,
      sourceName: ov.sourceName,
      creditLine: ov.creditLine,
    });
    if (!val.valid) throw new Error(`Invalid override for ${ov.slug}: ${val.reason}`);

    const r = await fetch(ov.url, { headers: { "User-Agent": UA, Accept: "image/*" } });
    if (!r.ok) throw new Error(`HTTP ${r.status} for ${ov.slug}`);
    const ct = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const buf = Buffer.from(await r.arrayBuffer());
    if (!ct.startsWith("image/") || buf.length < 3000) {
      throw new Error(`Bad image for ${ov.slug}: ${ct} ${buf.length}`);
    }
    const dims = getDims(buf, ct);
    const sha = crypto.createHash("sha256").update(buf).digest("hex");

    const existing = bySlug.get(ov.slug) || missingBySlug.get(ov.slug);
    if (!existing) throw new Error(`Work not found in manifest: ${ov.slug}`);

    bySlug.set(ov.slug, {
      workId: existing.workId,
      slug: ov.slug,
      category: existing.category,
      title: existing.title,
      url: ov.url,
      sourceName: ov.sourceName,
      sourceUrl: ov.sourceUrl,
      licenseCode: ov.licenseCode,
      creditLine: ov.creditLine,
      altText: ov.altText,
      objectPosition: ov.objectPosition,
      mimeType: ct,
      byteSize: buf.length,
      sha256Hash: sha,
      widthPx: dims.width,
      heightPx: dims.height,
      httpStatus: r.status,
      matchedBy: ov.matchedBy,
    });
    missingBySlug.delete(ov.slug);
  }

  const finalAssets = [...bySlug.values()].sort(
    (a, b) =>
      String(a.category).localeCompare(String(b.category)) ||
      String(a.slug).localeCompare(String(b.slug))
  );

  const seenSha = new Set<string>();
  for (const a of finalAssets) {
    const sha = String(a.sha256Hash);
    if (seenSha.has(sha)) throw new Error(`Duplicate SHA256 for ${a.slug}: ${sha}`);
    seenSha.add(sha);
    const val = validateArtworkMetadata({
      url: String(a.url),
      altText: String(a.altText),
      sourceName: String(a.sourceName),
      creditLine: String(a.creditLine),
    });
    if (!val.valid) throw new Error(`Validation failed for ${a.slug}: ${val.reason}`);
  }

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (f.endsWith(".sql")) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  const writeChunks = (prefix: string, stmts: string[], maxBytes = 34000) => {
    const files: string[] = [];
    let batch: string[] = [];
    let sz = 16;
    let idx = 1;
    const flush = () => {
      if (!batch.length) return;
      const fn = `${prefix}-${String(idx).padStart(2, "0")}.sql`;
      fs.writeFileSync(path.join(CHUNKS_DIR, fn), `BEGIN;\n${batch.join("\n")}\nCOMMIT;\n`, "utf8");
      files.push(fn);
      batch = [];
      sz = 16;
      idx++;
    };
    for (const s of stmts) {
      const b = Buffer.byteLength(s, "utf8") + 1;
      if (batch.length && sz + b > maxBytes) flush();
      batch.push(s);
      sz += b;
    }
    flush();
    return files;
  };

  const mediaStmts = finalAssets.map(
    (a) =>
      `INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('external_cdn', NULL, NULL, ${sqlStr(a.url as string)}, ${sqlStr(a.mimeType as string)}, ${(a.widthPx as number | null) ?? "NULL"}, ${(a.heightPx as number | null) ?? "NULL"}, ${a.byteSize as number}, ${sqlStr(a.sha256Hash as string)}, ${sqlStr(a.altText as string)}, ${sqlStr(a.creditLine as string)}, ${sqlStr(a.sourceName as string)}, ${sqlStr(a.sourceUrl as string)}, ${sqlStr(a.licenseCode as string)}, NULL, FALSE, ${sqlStr(a.objectPosition as string)}) ON CONFLICT (sha256_hash) DO NOTHING;`
  );
  const linkStmts = finalAssets.map(
    (a) =>
      `INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) SELECT w.id, ma.id, 'cover', TRUE, 0 FROM public.works w, public.media_assets ma WHERE w.slug = ${sqlStr(a.slug as string)} AND ma.sha256_hash = ${sqlStr(a.sha256Hash as string)} ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING;`
  );

  const assetFiles = writeChunks("01-media-assets", mediaStmts);
  const linkFiles = writeChunks("02-work-media-assets", linkStmts);

  const cleanupSql = `BEGIN;
DO $$
DECLARE
  v_links_del INT;
  v_assets_del INT;
BEGIN
  DELETE FROM public.work_media_assets
  WHERE asset_id IN (
    SELECT id FROM public.media_assets
    WHERE storage_provider = 'local_public' AND public_url LIKE '/artwork/%'
  );
  GET DIAGNOSTICS v_links_del = ROW_COUNT;
  IF v_links_del > 28 THEN
    RAISE EXCEPTION 'Refusing to delete % legacy work_media_assets links (expected <= 28)', v_links_del;
  END IF;

  DELETE FROM public.media_assets
  WHERE storage_provider = 'local_public' AND public_url LIKE '/artwork/%';
  GET DIAGNOSTICS v_assets_del = ROW_COUNT;
  IF v_assets_del > 28 THEN
    RAISE EXCEPTION 'Refusing to delete % legacy media_assets rows (expected <= 28)', v_assets_del;
  END IF;
END $$;
COMMIT;
`;
  fs.writeFileSync(path.join(CHUNKS_DIR, "99-remove-legacy-standins.sql"), cleanupSql, "utf8");

  const providerBreakdown: Record<string, number> = {};
  const categoryBreakdown: Record<string, { total: number; verified: number; missing: number }> = {};
  for (const a of finalAssets) {
    const src = String(a.sourceName);
    const cat = String(a.category);
    providerBreakdown[src] = (providerBreakdown[src] ?? 0) + 1;
    if (!categoryBreakdown[cat]) categoryBreakdown[cat] = { total: 0, verified: 0, missing: 0 };
    categoryBreakdown[cat].total++;
    categoryBreakdown[cat].verified++;
  }

  manifest.generatedAt = new Date().toISOString();
  manifest.verifiedCount = finalAssets.length;
  manifest.uniqueAssetCount = seenSha.size;
  manifest.duplicateHashCount = finalAssets.length - seenSha.size;
  manifest.missingCount = missingBySlug.size;
  manifest.providerBreakdown = providerBreakdown;
  manifest.categoryBreakdown = categoryBreakdown;
  manifest.sqlChunks = {
    mediaAssets: assetFiles,
    workMediaAssets: linkFiles,
    cleanup: "99-remove-legacy-standins.sql",
  };
  manifest.missingWorks = [...missingBySlug.values()];
  manifest.verifiedAssets = finalAssets;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

  console.log(
    JSON.stringify(
      {
        verifiedCount: finalAssets.length,
        uniqueAssetCount: seenSha.size,
        duplicateHashCount: finalAssets.length - seenSha.size,
        missingCount: missingBySlug.size,
        providerBreakdown,
        categoryBreakdown,
        assetFiles,
        linkFiles,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
