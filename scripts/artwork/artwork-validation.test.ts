import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveArtworkFraming,
  resolveArtworkOrientation,
} from "../../src/lib/artwork-framing";
import {
  isAllowedAuthenticArtworkUrl,
  validateArtworkMetadata,
} from "../../src/lib/artwork-validation";

test("accepts authentic official media CDN URLs", () => {
  const validUrls = [
    "https://image.tmdb.org/t/p/w780/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg",
    "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587-n1fmjUv4J6kM.jpg",
    "https://covers.openlibrary.org/b/id/10521270-L.jpg?default=false",
    "https://coverartarchive.org/release-group/f878ce13-430c-4060-a711-372c08530d43/front-500",
    "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/48/53/43/485343e3-dd6a-0034-faec-f4b6403f8108/13UMGIM63890.rgb.jpg/1000x1000bb.jpg",
    "https://ia801500.us.archive.org/12/items/mbid-1234/mbid-1234-5678_thumb500.jpg",
    "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg",
    "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/library_600x900.jpg",
    "https://image.api.playstation.com/vulcan/ap/rnd/202305/1234/cover.png",
    "https://cdn1.epicgames.com/spt-assets/abc/alan-wake-2.jpg",
    "https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg",
    "https://upload.wikimedia.org/wikipedia/en/a/a1/Example_cover.jpg",
  ];

  for (const url of validUrls) {
    assert.equal(isAllowedAuthenticArtworkUrl(url), true, `Expected valid: ${url}`);
  }
});

test("rejects local stand-ins, museum/NASA/stock/AI/search-thumbnail, and unsafe URLs", () => {
  const invalidUrls = [
    "",
    "   ",
    "/artwork/dune-part-two.jpg",
    "/artwork/frieren-beyond-journeys-end.jpg",
    "http://image.tmdb.org/t/p/w780/poster.jpg",
    "data:image/png;base64,iVBORw0KGgo=",
    "javascript:alert(1)",
    "not-a-url",
    "https://openaccess-cdn.clevelandart.org/1916.1030/1916.1030_web.jpg",
    "https://images-assets.nasa.gov/image/PIA12345/PIA12345~orig.jpg",
    "https://images.unsplash.com/photo-12345",
    "https://api.openverse.org/v1/images/abc",
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9Gc",
    "https://th.bing.com/th/id/OIP.example",
    "https://replicate.delivery/pbxt/abc/out.png",
    "https://oaidalleapiprodscus.blob.core.windows.net/private/org-123/img.png",
    "https://cdn.midjourney.com/abc/0_0.png",
    "https://example.com/fake-poster.jpg",
    "https://archive.org/download/fake.jpg",
    "https://evil-image.tmdb.org/t/p/w780/poster.jpg",
  ];

  for (const url of invalidUrls) {
    assert.equal(isAllowedAuthenticArtworkUrl(url), false, `Expected rejected: ${url}`);
  }
});

test("validateArtworkMetadata enforces URL, altText, sourceName, and creditLine", () => {
  assert.deepEqual(
    validateArtworkMetadata({
      url: "https://image.tmdb.org/t/p/w780/abc.jpg",
      altText: "Dune: Part Two official theatrical poster",
      sourceName: "TMDB",
      creditLine: "Official poster via TMDB",
    }),
    { valid: true }
  );

  assert.equal(
    validateArtworkMetadata({
      url: "/artwork/dune-part-two.jpg",
      altText: "Sculpted desert dunes",
      sourceName: "NASA Image Library",
      creditLine: "NASA",
    }).valid,
    false
  );

  assert.equal(
    validateArtworkMetadata({
      url: "https://image.tmdb.org/t/p/w780/abc.jpg",
      altText: "Hi",
      sourceName: "TMDB",
      creditLine: "Official poster via TMDB",
    }).valid,
    false
  );

  assert.equal(
    validateArtworkMetadata({
      url: "https://image.tmdb.org/t/p/w780/abc.jpg",
      altText: "Valid alt text",
      sourceName: "",
      creditLine: "Official poster via TMDB",
    }).valid,
    false
  );

  assert.equal(
    validateArtworkMetadata({
      url: "https://image.tmdb.org/t/p/w780/abc.jpg",
      altText: "Valid alt text",
      sourceName: "TMDB",
      creditLine: "   ",
    }).valid,
    false
  );
});

test("resolveArtworkOrientation detects portrait, square, and landscape dimensions", () => {
  assert.equal(resolveArtworkOrientation("cinema", 780, 1170), "portrait");
  assert.equal(resolveArtworkOrientation("broadcast", 780, 1170), "portrait");
  assert.equal(resolveArtworkOrientation("game", 600, 900), "portrait");
  assert.equal(resolveArtworkOrientation("game", 288, 345), "portrait");
  assert.equal(resolveArtworkOrientation("game", 273, 365), "portrait");
  assert.equal(resolveArtworkOrientation("cel", 460, 650), "portrait");
  assert.equal(resolveArtworkOrientation("vinyl", 500, 500), "square");
  assert.equal(resolveArtworkOrientation("vinyl", 500, 498), "square");
  assert.equal(resolveArtworkOrientation("cinema", 1920, 1080), "landscape");

  // Fallbacks when dimensions are missing
  assert.equal(resolveArtworkOrientation("vinyl"), "square");
  assert.equal(resolveArtworkOrientation("cinema"), "portrait");
  assert.equal(resolveArtworkOrientation("broadcast"), "portrait");
  assert.equal(resolveArtworkOrientation("game"), "portrait");
  assert.equal(resolveArtworkOrientation("cel"), "portrait");
  assert.equal(resolveArtworkOrientation("manga"), "portrait");
  assert.equal(resolveArtworkOrientation("book"), "portrait");
});

test("resolveArtworkFraming keeps portrait, square, and landscape artwork uncropped", () => {
  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "cinema",
      aspect: "auto",
      widthPx: 780,
      heightPx: 1170,
    }),
    { aspectClass: "aspect-[2/3]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "broadcast",
      aspect: "auto",
      widthPx: 780,
      heightPx: 1170,
    }),
    { aspectClass: "aspect-[2/3]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "game",
      aspect: "auto",
      widthPx: 600,
      heightPx: 900,
    }),
    { aspectClass: "aspect-[2/3]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "game",
      aspect: "auto",
      widthPx: 288,
      heightPx: 345,
    }),
    { aspectClass: "aspect-[2/3]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "game",
      aspect: "auto",
      widthPx: 273,
      heightPx: 365,
    }),
    { aspectClass: "aspect-[2/3]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "cel",
      aspect: "auto",
      widthPx: 460,
      heightPx: 650,
    }),
    { aspectClass: "aspect-[7/10]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "manga",
      aspect: "poster",
      widthPx: 460,
      heightPx: 650,
    }),
    { aspectClass: "aspect-[7/10]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "vinyl",
      aspect: "auto",
      widthPx: 500,
      heightPx: 500,
    }),
    { aspectClass: "aspect-square", fitClass: "object-contain", orientation: "square" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "vinyl",
      aspect: "poster",
      widthPx: 500,
      heightPx: 500,
    }),
    { aspectClass: "aspect-square", fitClass: "object-contain", orientation: "square" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "cinema",
      aspect: "auto",
      widthPx: 1920,
      heightPx: 1080,
    }),
    { aspectClass: "aspect-[16/10]", fitClass: "object-contain", orientation: "landscape" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "cinema",
      aspect: "landscape",
      widthPx: 780,
      heightPx: 1170,
    }),
    { aspectClass: "aspect-[16/10]", fitClass: "object-contain", orientation: "portrait" }
  );

  assert.deepEqual(
    resolveArtworkFraming({
      frameTreatment: "cinema",
      aspect: "landscape",
      widthPx: 1920,
      heightPx: 1080,
    }),
    { aspectClass: "aspect-[16/10]", fitClass: "object-cover", orientation: "landscape" }
  );

  // Undefined dimensions fall back safely
  assert.deepEqual(
    resolveArtworkFraming({ frameTreatment: "book", aspect: "auto" }),
    { aspectClass: "aspect-[2/3]", fitClass: "object-contain", orientation: "portrait" }
  );
  assert.deepEqual(
    resolveArtworkFraming({ frameTreatment: "vinyl", aspect: "auto" }),
    { aspectClass: "aspect-square", fitClass: "object-contain", orientation: "square" }
  );
});
