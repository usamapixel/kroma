import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deduplicateCandidates } from "./dedup";
import {
  chunkIds,
  cleanOpenLibraryDescription,
  fetchWikidataEntitiesBatched,
  isAllowedIsbnPrefixForLanguage,
  isLiteraryWorkEntity,
  isValidIsbn13,
  normalizeOpenLibraryWork,
  resolveCanonicalOpenLibraryWork,
  selectCanonicalIsbn13,
  validateOpenLibraryCoverUrl,
  type FetchLike,
} from "./providers/openlibrary";
import { generateStagedSql } from "./report";
import type {
  CatalogSnapshot,
  ExistingWorkRef,
  NormalizedWorkCandidate,
} from "./types";
import { validateCandidate } from "./validate";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeMockFetch(routes: Record<string, () => Response>): FetchLike {
  return async (input) => {
    const url = String(input);
    const handler = routes[url];
    if (handler) return handler();
    return new Response(JSON.stringify({ error: "not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  };
}

function makeBookSnapshot(): CatalogSnapshot {
  const godfatherMovie: ExistingWorkRef = {
    id: "work-godfather-movie",
    slug: "the-godfather",
    categorySlug: "movies",
    title: "The Godfather",
    originalTitle: null,
    editionCode: "MOV · 001",
    releaseYear: 1972,
    normalizedTitles: ["the godfather"],
  };
  const darkForest: ExistingWorkRef = {
    id: "work-dark-forest",
    slug: "the-dark-forest",
    categorySlug: "books",
    title: "The Dark Forest",
    originalTitle: null,
    editionCode: "BOK · 012",
    releaseYear: 2008,
    normalizedTitles: ["the dark forest"],
  };
  const piranesi: ExistingWorkRef = {
    id: "work-piranesi",
    slug: "piranesi",
    categorySlug: "books",
    title: "Piranesi",
    originalTitle: null,
    editionCode: "BOK · 001",
    releaseYear: 2020,
    normalizedTitles: ["piranesi"],
  };

  return {
    loadedAt: "2026-12-30T00:00:00.000Z",
    categorySlugToId: new Map([
      ["movies", 1],
      ["books", 2],
      ["tv-series", 3],
    ]),
    categoryShortCode: new Map([
      ["movies", "MOV"],
      ["books", "BOK"],
      ["tv-series", "TVS"],
    ]),
    highestEditionByCategory: new Map([
      ["movies", 96],
      ["books", 17],
      ["tv-series", 238],
    ]),
    worksById: new Map([
      [godfatherMovie.id, godfatherMovie],
      [darkForest.id, darkForest],
      [piranesi.id, piranesi],
    ]),
    worksBySlug: new Map([
      [godfatherMovie.slug, godfatherMovie],
      [darkForest.slug, darkForest],
      [piranesi.slug, piranesi],
    ]),
    worksByExtId: new Map([
      ["wikidata::Q47703", godfatherMovie],
      ["wikidata::Q607276", darkForest],
      ["openlibrary::OL20893680W", piranesi],
      ["isbn::9781526681539", piranesi],
      ["wikidata::Q99434216", piranesi],
    ]),
    creatorsByExtId: new Map(),
    creatorsByNameKey: new Map(),
    creatorSlugs: new Set(),
    orgsByExtId: new Map(),
    orgsByNameKey: new Map(),
    orgSlugs: new Set(),
    charactersByExtId: new Map(),
    charactersBySlug: new Map(),
    characterSlugs: new Set(),
    genreSlugs: new Set(["sci-fi", "fantasy", "crime", "drama", "classic", "literary"]),
    genreNamesLower: new Set(["sci-fi", "fantasy", "crime", "drama", "classic", "literary"]),
    verifiedConnKeys: new Set(),
    verifiedBidirKeys: new Set(),
    internalTablesStatus: [],
  };
}

describe("Open Library Ingestion Adapter", () => {
  it("follows /type/redirect chains and guards against redirect cycles", async () => {
    const mockFetch = makeMockFetch({
      "https://openlibrary.org/works/OL14933414W.json": () =>
        jsonResponse({
          type: { key: "/type/redirect" },
          location: "/works/OL27513W",
        }),
      "https://openlibrary.org/works/OL27513W.json": () =>
        jsonResponse({
          type: { key: "/type/work" },
          title: "The Fellowship of the Ring",
          description: "The first volume of The Lord of the Rings.",
        }),
      "https://openlibrary.org/works/OL27513W/editions.json?limit=5": () =>
        jsonResponse({ size: 319, entries: [] }),
    });

    const resolved = await resolveCanonicalOpenLibraryWork("OL14933414W", {
      fetchFn: mockFetch,
    });
    assert.equal(resolved.canonicalWorkId, "OL27513W");
    assert.deepEqual(resolved.redirectedFrom, ["OL14933414W"]);
    assert.equal(resolved.editionCount, 319);

    const cycleFetch = makeMockFetch({
      "https://openlibrary.org/works/OL1W.json": () =>
        jsonResponse({ type: { key: "/type/redirect" }, location: "/works/OL2W" }),
      "https://openlibrary.org/works/OL2W.json": () =>
        jsonResponse({ type: { key: "/type/redirect" }, location: "/works/OL1W" }),
    });
    await assert.rejects(
      () => resolveCanonicalOpenLibraryWork("OL1W", { fetchFn: cycleFetch }),
      /cycle/i
    );
  });

  it("dereferences edition IDs (OL...M) to their canonical parent work", async () => {
    const mockFetch = makeMockFetch({
      "https://openlibrary.org/books/OL26785215M.json": () =>
        jsonResponse({
          key: "/books/OL26785215M",
          title: "SIogun",
          works: [{ key: "/works/OL2918756W" }],
        }),
      "https://openlibrary.org/works/OL2918756W.json": () =>
        jsonResponse({
          type: { key: "/type/work" },
          title: "Shōgun",
          description: "A sweeping epic of feudal Japan.",
        }),
      "https://openlibrary.org/works/OL2918756W/editions.json?limit=5": () =>
        jsonResponse({ size: 23, entries: [] }),
    });

    const resolved = await resolveCanonicalOpenLibraryWork("OL26785215M", {
      fetchFn: mockFetch,
    });
    assert.equal(resolved.canonicalWorkId, "OL2918756W");
    assert.deepEqual(resolved.redirectedFrom, ["OL26785215M"]);
  });

  it("rejects thin translation stubs in favor of richer canonical works", async () => {
    const mockFetch = makeMockFetch({
      "https://openlibrary.org/works/OL29239029W.json": () =>
        jsonResponse({ type: { key: "/type/work" }, title: "Silo" }),
      "https://openlibrary.org/works/OL29239029W/editions.json?limit=5": () =>
        jsonResponse({ size: 5, entries: [] }),
      "https://openlibrary.org/search.json?title=Wool&limit=10&author=Hugh+Howey":
        () =>
          jsonResponse({
            docs: [
              { key: "/works/OL29239029W", title: "Silo", edition_count: 5 },
              { key: "/works/OL16800608W", title: "Wool", edition_count: 25 },
            ],
          }),
      "https://openlibrary.org/works/OL16800608W.json": () =>
        jsonResponse({
          type: { key: "/type/work" },
          title: "Wool",
          description: "Humanity survives in a giant underground silo.",
        }),
    });

    const resolved = await resolveCanonicalOpenLibraryWork("OL29239029W", {
      expectedTitle: "Wool",
      expectedAuthor: "Hugh Howey",
      fetchFn: mockFetch,
    });
    assert.equal(resolved.canonicalWorkId, "OL16800608W");
    assert.equal(resolved.replacedStubFrom, "OL29239029W");
    assert.equal(resolved.editionCount, 25);
  });

  it("chunks Wikidata wbgetentities at <= 30 IDs and rejects non-literary homonyms", () => {
    const ids = Array.from({ length: 51 }, (_, i) => `Q${i + 1}`);
    const batches = chunkIds(ids);
    assert.equal(batches.length, 2);
    assert.equal(batches[0].length, 30);
    assert.equal(batches[1].length, 21);

    assert.equal(
      isLiteraryWorkEntity({
        id: "Q1218503",
        claims: { P31: [{ mainsnak: { datavalue: { type: "wikibase-entityid", value: { id: "Q532" } } } }] },
      }),
      false
    );
    assert.equal(
      isLiteraryWorkEntity({
        id: "Q8033746",
        claims: { P31: [{ mainsnak: { datavalue: { type: "wikibase-entityid", value: { id: "Q7725634" } } } }] },
      }),
      true
    );
  });

  it("fetches Wikidata entities in batches of <= 30 IDs", async () => {
    const seenBatchSizes: number[] = [];
    const mockFetch: FetchLike = async (input) => {
      const u = new URL(String(input));
      const ids = (u.searchParams.get("ids") ?? "").split("|").filter(Boolean);
      seenBatchSizes.push(ids.length);
      const entities: Record<string, { id: string }> = {};
      for (const id of ids) entities[id] = { id };
      return jsonResponse({ entities });
    };
    const ids = Array.from({ length: 51 }, (_, i) => `Q${100 + i}`);
    const map = await fetchWikidataEntitiesBatched(ids, mockFetch);
    assert.deepEqual(seenBatchSizes, [30, 21]);
    assert.equal(map.size, 51);
  });

  it("validates ISBN-13 check digits, registration prefixes, and /isbn/ round-trip work keys", async () => {
    assert.equal(isValidIsbn13("9781455563920"), true);
    assert.equal(isValidIsbn13("9781455563921"), false);
    assert.equal(isAllowedIsbnPrefixForLanguage("9791033915409", "en"), false);
    assert.equal(isAllowedIsbnPrefixForLanguage("9781455563920", "en"), true);

    const mockFetch = makeMockFetch({
      "https://openlibrary.org/isbn/9788375780635.json": () =>
        jsonResponse({
          isbn_13: ["9788375780635"],
          works: [{ key: "/works/OL24339533W" }], // mismatch!
        }),
      "https://openlibrary.org/isbn/9780316029186.json": () =>
        jsonResponse({
          title: "The Last Wish",
          isbn_13: ["9780316029186"],
          publishers: ["Orbit"],
          number_of_pages: 288,
          languages: [{ key: "/languages/eng" }],
          works: [{ key: "/works/OL2577482W" }],
        }),
    });

    const picked = await selectCanonicalIsbn13(
      "OL2577482W",
      [
        { isbn_13: ["9788375780635"], publishers: ["SuperNOWA"] },
        {
          isbn_13: ["9780316029186"],
          publishers: ["Orbit"],
          languages: [{ key: "/languages/eng" }],
          number_of_pages: 288,
        },
      ],
      { expectedLanguageIso: "en", fetchFn: mockFetch }
    );
    assert.ok(picked);
    assert.equal(picked.isbn13, "9780316029186");
    assert.equal(picked.pages, 288);
    assert.equal(picked.publisher, "Orbit");
  });

  it("cleans descriptions, preserves nullable pages, and never inherits work originCountry for authors", () => {
    const cleaned = cleanOpenLibraryDescription(
      "An epic [story](https://example.com) about &ldquo;identity&rdquo; and memory.\n\n---\nSource: https://example.com"
    );
    assert.equal(cleaned, 'An epic story about "identity" and memory.');

    const anne = normalizeOpenLibraryWork({
      canonicalWorkId: "OL77746W",
      work: {
        title: "Anne of Green Gables",
        description: "An imaginative orphan finds a home at Green Gables.",
        first_publish_date: "1908",
        subjects: ["Classics", "Drama"],
      },
      authors: [{ key: "/authors/OL38632A", name: "L. M. Montgomery" }],
      wikidataQid: "Q565911",
      override: { originCountry: "CA", originalLanguage: "en", pages: null },
    });

    assert.equal(anne.durationOrLength, null);
    assert.equal(anne.originCountry, "CA");
    assert.equal(anne.creators[0].country, null);
    const val = validateCandidate(anne);
    assert.equal(val.valid, true, JSON.stringify(val.errors));
  });

  it("rejects disallowed cover hosts, missing ?default=false, and tiny 1x1 GIFs", async () => {
    const noParam = await validateOpenLibraryCoverUrl(
      "https://covers.openlibrary.org/b/id/14627060-L.jpg",
      "The Fellowship of the Ring",
      "OL27513W"
    );
    assert.equal(noParam.valid, false);
    assert.match(noParam.reason ?? "", /default=false/);

    const blockedHost = await validateOpenLibraryCoverUrl(
      "https://images.unsplash.com/photo-123?default=false",
      "The Fellowship of the Ring",
      "OL27513W"
    );
    assert.equal(blockedHost.valid, false);

    const tinyGifFetch: FetchLike = async () =>
      new Response(new Uint8Array(43), {
        status: 200,
        headers: { "Content-Type": "image/gif" },
      });
    const tiny = await validateOpenLibraryCoverUrl(
      "https://covers.openlibrary.org/b/id/14627060-L.jpg?default=false",
      "The Fellowship of the Ring",
      "OL27513W",
      tinyGifFetch
    );
    assert.equal(tiny.valid, false);
    assert.match(tiny.reason ?? "", /too small/i);

    const goodFetch: FetchLike = async () =>
      new Response(new Uint8Array(12_000), {
        status: 200,
        headers: { "Content-Type": "image/jpeg" },
      });
    const good = await validateOpenLibraryCoverUrl(
      "https://covers.openlibrary.org/b/id/14627060-L.jpg?default=false",
      "The Fellowship of the Ring",
      "OL27513W",
      goodFetch
    );
    assert.equal(good.valid, true);
  });

  it("deduplicates existing books, allows cross-category counterparts, withholds series-level adaptations, and emits safe unpublished SQL", () => {
    const snap = makeBookSnapshot();

    const dupPiranesi = normalizeOpenLibraryWork({
      canonicalWorkId: "OL20893680W",
      work: { title: "Piranesi", first_publish_date: "2020" },
      wikidataQid: "Q99434216",
      override: { slug: "piranesi", genres: [{ slug: "fantasy", name: "Fantasy" }] },
    });

    const godfatherNovel: NormalizedWorkCandidate = normalizeOpenLibraryWork({
      canonicalWorkId: "OL1673205W",
      work: {
        title: "The Godfather",
        description: "The Corleone crime family navigates betrayal and power in postwar New York.",
        first_publish_date: "1969",
      },
      authors: [{ key: "/authors/OL1673A", name: "Mario Puzo" }],
      wikidataQid: "Q243556",
      override: {
        slug: "the-godfather-novel",
        originCountry: "US",
        originalLanguage: "en",
        status: "classic",
        pages: 454,
        genres: [{ slug: "crime", name: "Crime" }],
        relations: [
          {
            direction: "target_is_this",
            otherProvider: "wikidata",
            otherExternalId: "Q47703",
            otherTitle: "The Godfather",
            otherMediaType: "MOVIES",
            relationType: "adaptation_of",
            isBidirectional: false,
            explanation: "Wikidata Q47703 P144 -> Q243556.",
            evidenceType: "wikidata_claim",
            evidenceSource: "Wikidata Q47703 P144 -> Q243556",
            evidenceUrl: "https://www.wikidata.org/wiki/Q47703",
            rawRelationType: "WIKIDATA_ADAPTATION_OF",
          },
        ],
      },
    });

    const deathsEnd: NormalizedWorkCandidate = normalizeOpenLibraryWork({
      canonicalWorkId: "OL17610507W",
      work: {
        title: "Death's End",
        description: "The concluding volume of Cixin Liu's Remembrance of Earth's Past trilogy.",
        first_publish_date: "2010",
      },
      authors: [{ key: "/authors/OL7229591A", name: "Cixin Liu" }],
      wikidataQid: "Q607511",
      override: {
        slug: "deaths-end",
        originCountry: "CN",
        originalLanguage: "zh",
        status: "completed",
        pages: 728,
        genres: [{ slug: "sci-fi", name: "Sci-Fi" }],
        relations: [
          {
            direction: "source_is_this",
            otherProvider: "wikidata",
            otherExternalId: "Q607276",
            otherTitle: "The Dark Forest",
            otherMediaType: "BOOKS",
            relationType: "sequel_to",
            isBidirectional: false,
            explanation: "Book 3 concluding trilogy after The Dark Forest.",
            evidenceType: "editorial_citation",
            evidenceSource: "Open Library (Tor Books ISBN 9780765377104) & Wikipedia",
            evidenceUrl: "https://openlibrary.org/isbn/9780765377104.json",
            rawRelationType: "PHASE3_VERIFIED_SEQUEL_TO",
          },
        ],
        ambiguousRelations: [
          {
            fromProviderId: "OL257943W",
            fromTitle: "A Game of Thrones",
            otherProvider: "wikidata",
            otherExternalId: "Q23572",
            otherTitle: "Game of Thrones",
            rawRelationType: "HELD_SERIES_ADAPTATION_OF",
            reason: "UNRESOLVED_DO_NOT_VERIFY_AS_SINGLE_BOOK_ADAPTATION",
          },
        ],
      },
    });

    const dedup = deduplicateCandidates([dupPiranesi, godfatherNovel, deathsEnd], snap);
    assert.equal(dedup.existingDuplicates.length, 1);
    assert.equal(dedup.existingDuplicates[0].candidate.slug, "piranesi");
    assert.equal(dedup.newCandidates.length, 2);
    assert.equal(dedup.newCandidates[0].assignedEditionCode, "BOK · 018");
    assert.equal(dedup.newCandidates[1].assignedEditionCode, "BOK · 019");
    assert.equal(dedup.proposedRelations.length, 2);
    assert.ok(
      dedup.proposedRelations.some(
        (r) =>
          r.sourceSlug === "the-godfather" &&
          r.targetSlug === "the-godfather-novel" &&
          r.relationType === "adaptation_of"
      )
    );
    assert.ok(
      dedup.proposedRelations.some(
        (r) =>
          r.sourceSlug === "deaths-end" &&
          r.targetSlug === "the-dark-forest" &&
          r.relationType === "sequel_to"
      )
    );
    assert.equal(dedup.skippedRelations.length, 1);
    assert.equal(dedup.skippedRelations[0].otherExternalId, "Q23572");

    const sql = generateStagedSql({
      provider: "openlibrary",
      category: "books",
      batchName: "unit-test",
      dedup,
      snapshot: snap,
    });
    assert.match(sql, /^[\s\S]*BEGIN;/);
    assert.match(sql, /COMMIT;\s*$/);
    assert.ok(!/\b(?:UPDATE|DELETE|DROP|ALTER|TRUNCATE)\b/i.test(sql.replace(/^--.*$/gm, "")));
    assert.ok(sql.includes("ON CONFLICT"));
    assert.ok(!sql.includes("TRUE, FALSE, FALSE")); // never publishes
    assert.ok(sql.includes("FALSE, FALSE, FALSE")); // is_published, is_featured, is_trending all FALSE
  });

  it("allows BCE and pre-1800 release years for books while enforcing 1800+ for non-books", () => {
    const artOfWar = normalizeOpenLibraryWork({
      canonicalWorkId: "OL14933414W",
      work: { title: "The Art of War", description: "Ancient Chinese military treatise." },
      authors: [{ key: "/authors/OL12345A", name: "Sun Tzu" }],
      wikidataQid: "Q8251",
      override: {
        slug: "the-art-of-war",
        originCountry: "CN",
        originalLanguage: "zh",
        releaseYear: -500,
        status: "classic",
      },
    });
    const bceResult = validateCandidate(artOfWar);
    assert.equal(bceResult.valid, true, JSON.stringify(bceResult.errors));

    const donQuixote = normalizeOpenLibraryWork({
      canonicalWorkId: "OL27513W",
      work: { title: "Don Quixote", description: "Spanish chivalric novel." },
      authors: [{ key: "/authors/OL23456A", name: "Miguel de Cervantes" }],
      wikidataQid: "Q480",
      override: {
        slug: "don-quixote",
        originCountry: "ES",
        originalLanguage: "es",
        releaseYear: 1605,
        status: "classic",
      },
    });
    const earlyModernResult = validateCandidate(donQuixote);
    assert.equal(earlyModernResult.valid, true, JSON.stringify(earlyModernResult.errors));

    const badNonBook: NormalizedWorkCandidate = {
      ...donQuixote,
      categorySlug: "movies",
      releaseYear: 1700,
    };
    const movieResult = validateCandidate(badNonBook);
    assert.equal(movieResult.valid, false);
    assert.ok(movieResult.errors.some((e) => e.code === "INVALID_RELEASE_YEAR"));
  });
});
