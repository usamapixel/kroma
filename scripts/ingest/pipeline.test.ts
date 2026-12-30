import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import {
  applySqlFileToSnapshot,
  deduplicateCandidates,
  loadOfflineSeedCatalogSnapshot,
  makeWorkExtLookupKey,
  normalizeEntityNameKey,
  normalizeTitleKey,
} from "./dedup";
import {
  cleanTmdbCharacterName,
  collapseWs,
  countAiredSeasonsAndEpisodes,
  CURATED_TV_VERIFIED_RELATIONS,
  deduplicateTmdbNetworks,
  extractTmdbCharacterNames,
  normalizeTmdbNetworkName,
  slugifyOrganizationName,
  mapTmdbGenres,
  normalizeTmdbMovie,
  normalizeTmdbTv,
  selectCuratedTmdbCandidates,
  shouldExcludeTmdbTvItem,
} from "./providers/tmdb";
import {
  type AniListMediaNode,
  classifyCharacterAliases,
  cleanCharacterSummary,
  decodeHtmlEntities,
  deriveTagline,
  detectSequelInstallment,
  filterCharacterAliases,
  mapAniListRelations,
  mapAniListRelationsDetailed,
  normalizeAniListNode,
  selectCuratedCandidates,
  splitSentences,
} from "./providers/anilist";
import { generateStagedSql } from "./report";
import type { CatalogSnapshot, ExistingWorkRef, NormalizedWorkCandidate } from "./types";
import { validateCandidate } from "./validate";

function makeSampleAniListNode(
  overrides: Partial<AniListMediaNode> = {}
): AniListMediaNode {
  return {
    id: 999001,
    idMal: 888001,
    siteUrl: "https://anilist.co/anime/999001",
    type: "ANIME",
    format: "TV",
    status: "FINISHED",
    countryOfOrigin: "JP",
    episodes: 12,
    duration: 24,
    chapters: null,
    volumes: null,
    averageScore: 86,
    popularity: 120000,
    startDate: { year: 2022, month: 4, day: 10 },
    endDate: { year: 2022, month: 6, day: 26 },
    title: {
      romaji: "Kroma Test Monogatari",
      english: "Kroma's Test Story",
      native: "クロマテスト物語",
    },
    description: "First sentence here.<br>Second <i>detail</i> ~!spoiler!~.",
    genres: ["Drama", "Sci-Fi"],
    studios: {
      nodes: [
        {
          id: 11,
          name: "MADHOUSE",
          isAnimationStudio: true,
          siteUrl: "https://anilist.co/studio/11",
        },
      ],
    },
    staff: {
      edges: [
        {
          role: "Director",
          node: {
            id: 500,
            name: { full: "Taro Yamada", native: "山田太郎" },
            siteUrl: "https://anilist.co/staff/500",
          },
        },
        {
          role: "Key Animation",
          node: {
            id: 501,
            name: { full: "Ignored Minor Staff", native: null },
            siteUrl: "https://anilist.co/staff/501",
          },
        },
      ],
    },
    characters: {
      edges: [
        {
          role: "MAIN",
          node: {
            id: 700,
            name: {
              full: "Akira Sato",
              native: "佐藤アキラ",
              alternative: ["Akira Sato", "The Archivist"],
            },
            description: "Lead archivist.",
            siteUrl: "https://anilist.co/character/700",
          },
        },
      ],
    },
    relations: {
      edges: [
        {
          relationType: "SOURCE",
          node: {
            id: 118586,
            type: "MANGA",
            format: "MANGA",
            title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey's End" },
            siteUrl: "https://anilist.co/manga/118586",
          },
        },
        {
          relationType: "ADAPTATION",
          node: {
            id: 120001,
            type: "MANGA",
            format: "MANGA",
            title: { romaji: "Adapted Work", english: null },
            siteUrl: "https://anilist.co/manga/120001",
          },
        },
        {
          relationType: "SEQUEL",
          node: {
            id: 120002,
            type: "ANIME",
            format: "TV",
            startDate: { year: 2024, month: null, day: null },
            title: { romaji: "Part Two", english: null },
            siteUrl: "https://anilist.co/anime/120002",
          },
        },
        {
          relationType: "PREQUEL",
          node: {
            id: 120003,
            type: "ANIME",
            format: "TV",
            startDate: { year: 2020, month: null, day: null },
            title: { romaji: "Part Zero", english: null },
            siteUrl: "https://anilist.co/anime/120003",
          },
        },
        {
          relationType: "PARENT",
          node: {
            id: 120004,
            type: "ANIME",
            format: "TV",
            title: { romaji: "Parent Show", english: null },
            siteUrl: "https://anilist.co/anime/120004",
          },
        },
        {
          relationType: "SPIN_OFF",
          node: {
            id: 120005,
            type: "ANIME",
            format: "TV",
            title: { romaji: "Side Spin-Off", english: null },
            siteUrl: "https://anilist.co/anime/120005",
          },
        },
        {
          relationType: "SIDE_STORY",
          node: {
            id: 120006,
            type: "ANIME",
            format: "OVA",
            title: { romaji: "OVA Extra", english: null },
            siteUrl: "https://anilist.co/anime/120006",
          },
        },
        {
          relationType: "CHARACTER",
          node: {
            id: 120007,
            type: "ANIME",
            format: "MUSIC",
            title: { romaji: "MV Cameo", english: null },
            siteUrl: "https://anilist.co/anime/120007",
          },
        },
        {
          relationType: "OTHER",
          node: {
            id: 120008,
            type: "ANIME",
            format: "SPECIAL",
            title: { romaji: "Promo", english: null },
            siteUrl: "https://anilist.co/anime/120008",
          },
        },
      ],
    },
    ...overrides,
  };
}

function makeEmptySnapshot(): CatalogSnapshot {
  const frierenRef = {
    id: "uuid-frieren",
    slug: "frieren-beyond-journeys-end",
    categorySlug: "anime",
    title: "Frieren: Beyond Journey's End",
    originalTitle: "葬送のフリーレン",
    editionCode: "ANM · 001",
    releaseYear: 2023,
    normalizedTitles: [
      normalizeTitleKey("Frieren: Beyond Journey's End"),
      normalizeTitleKey("葬送のフリーレン"),
    ],
  };
  return {
    loadedAt: "2026-12-27T00:00:00.000Z",
    categorySlugToId: new Map([
      ["anime", 1],
      ["manga", 2],
    ]),
    categoryShortCode: new Map([
      ["anime", "ANM"],
      ["manga", "MNG"],
    ]),
    highestEditionByCategory: new Map([
      ["anime", 15],
      ["manga", 16],
    ]),
    worksById: new Map([["uuid-frieren", frierenRef]]),
    worksBySlug: new Map([["frieren-beyond-journeys-end", frierenRef]]),
    worksByExtId: new Map([["anilist::154587", frierenRef]]),
    creatorsByExtId: new Map(),
    creatorsByNameKey: new Map(),
    creatorSlugs: new Set(),
    orgsByExtId: new Map(),
    orgsByNameKey: new Map([["productionig", "production-ig"]]),
    orgSlugs: new Set(["madhouse", "production-ig"]),
    charactersByExtId: new Map(),
    charactersBySlug: new Map(),
    characterSlugs: new Set(),
    genreSlugs: new Set(["drama", "sci-fi"]),
    genreNamesLower: new Set(["drama", "sci-fi"]),
    verifiedConnKeys: new Set(),
    verifiedBidirKeys: new Set(),
    internalTablesStatus: [],
  };
}

describe("Phase 1 Ingestion Pipeline", () => {
  it("normalizes AniList node cleanly and filters minor roles / duplicate aliases", () => {
    const candidate = normalizeAniListNode(makeSampleAniListNode(), "anime");
    assert.equal(candidate.ratingScore, 8.6);
    assert.equal(candidate.synopsis, "First sentence here. Second detail.");
    assert.equal(candidate.creators.length, 1);
    assert.equal(candidate.creators[0].role, "director");
    assert.deepEqual(
      candidate.characters[0].aliases.map((a) => a.alias),
      ["The Archivist"]
    );
    assert.equal(validateCandidate(candidate).valid, true);
  });

  it("maps typed AniList relations with accurate directionality and skips noisy types", () => {
    const rels = mapAniListRelations(makeSampleAniListNode());
    const byRaw = new Map(rels.map((r) => [r.rawRelationType, r]));
    assert.equal(byRaw.size, 7);
    assert.equal(byRaw.has("CHARACTER"), false);
    assert.equal(byRaw.has("OTHER"), false);
    assert.equal(byRaw.get("SOURCE")?.direction, "source_is_this");
    assert.equal(byRaw.get("SOURCE")?.relationType, "adaptation_of");
    assert.equal(byRaw.get("ADAPTATION")?.direction, "target_is_this");
    assert.equal(byRaw.get("SEQUEL")?.direction, "target_is_this");
    assert.equal(byRaw.get("SEQUEL")?.relationType, "sequel_to");
    assert.equal(byRaw.get("PREQUEL")?.direction, "source_is_this");
    assert.equal(byRaw.get("PREQUEL")?.relationType, "sequel_to");
    assert.equal(byRaw.get("PARENT")?.direction, "source_is_this");
    assert.equal(byRaw.get("PARENT")?.relationType, "spinoff_of");
    assert.equal(byRaw.get("SPIN_OFF")?.direction, "target_is_this");
    assert.equal(byRaw.get("SIDE_STORY")?.isBidirectional, true);
    assert.equal(byRaw.get("SIDE_STORY")?.relationType, "companion_work");
  });

  it("rejects schema-violating candidates", () => {
    const base = normalizeAniListNode(makeSampleAniListNode(), "anime");
    const bad: NormalizedWorkCandidate = {
      ...base,
      originCountry: "JPN",
      releaseYear: 2024,
      endYear: 2022,
      status: "invalid_status" as NormalizedWorkCandidate["status"],
      attributes: {
        artwork: {
          ...base.attributes.artwork,
          motif: "orbit" as NormalizedWorkCandidate["attributes"]["artwork"]["motif"],
        },
      },
      externalIdentifiers: [
        { provider: "anilist", externalId: "1", externalUrl: "http://insecure.example" },
      ],
      characters: [
        {
          ...base.characters[0],
          aliases: [{ alias: "akira sato", aliasType: "alternate", language: null }],
        },
      ],
    };
    const res = validateCandidate(bad);
    assert.equal(res.valid, false);
    const codes = new Set(res.errors.map((e) => e.code));
    assert.ok(codes.has("INVALID_COUNTRY_CODE"));
    assert.ok(codes.has("INVALID_YEAR_RANGE"));
    assert.ok(codes.has("INVALID_STATUS"));
    assert.ok(codes.has("INVALID_MOTIF"));
    assert.ok(codes.has("INVALID_EXTERNAL_URL"));
    assert.ok(codes.has("DUPLICATE_BASE_NAME_ALIAS"));
  });

  it("deduplicates exact AniList IDs, flags curly-quote title/year matches, and assigns edition codes", () => {
    const snap = makeEmptySnapshot();
    const exactDup = normalizeAniListNode(
      makeSampleAniListNode({
        id: 154587,
        title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey’s End", native: "葬送のフリーレン" },
      }),
      "anime"
    );
    const fuzzyDup = normalizeAniListNode(
      makeSampleAniListNode({
        id: 777777,
        idMal: null,
        startDate: { year: 2023, month: 9, day: 29 },
        title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey’s End (Anime)", native: "葬送のフリーレン" },
      }),
      "anime"
    );
    const fresh = normalizeAniListNode(makeSampleAniListNode(), "anime");

    const dedup = deduplicateCandidates([exactDup, fuzzyDup, fresh], snap);
    assert.equal(dedup.existingDuplicates.length, 1);
    assert.equal(dedup.existingDuplicates[0].matchedWork?.slug, "frieren-beyond-journeys-end");
    assert.equal(dedup.potentialMatches.length, 1);
    assert.equal(dedup.potentialMatches[0].matchedWork?.slug, "frieren-beyond-journeys-end");
    assert.equal(dedup.newCandidates.length, 1);
    assert.equal(dedup.newCandidates[0].assignedEditionCode, "ANM · 016");
    assert.equal(dedup.reusedEntities.organizations, 1); // madhouse reused
    assert.equal(dedup.reusedEntities.genres, 2); // drama, sci-fi reused
  });

  it("generates safe unpublished transactional SQL with proper quote escaping", () => {
    const snap = makeEmptySnapshot();
    const fresh = normalizeAniListNode(makeSampleAniListNode(), "anime");
    const dedup = deduplicateCandidates([fresh], snap);
    const sql = generateStagedSql({
      provider: "anilist",
      category: "anime",
      dedup,
      snapshot: snap,
    });
    assert.ok(sql.includes("\nBEGIN;\n"));
    assert.ok(sql.trimEnd().endsWith("COMMIT;"));
    assert.ok(sql.includes("'Kroma''s Test Story'"));
    assert.ok(sql.includes("FALSE, FALSE, FALSE\n) ON CONFLICT (slug) DO NOTHING;"));
    assert.ok(sql.includes("WHERE work_id IS NOT NULL DO NOTHING;"));
    assert.equal(/\b(UPDATE|DELETE|TRUNCATE|DROP|ALTER)\b/.test(sql.replace(/--.*$/gm, "")), false);
    assert.ok(
      !sql.includes("ON CONFLICT (slug) DO NOTHING;") ||
        !sql.includes("INSERT INTO public.genres")
    );
  });

  it("filters noisy character aliases while keeping legitimate titles and native names", () => {
    const aliases = filterCharacterAliases("Gintoki Sakata", "坂田銀時", [
      "Gintoki Sakata",
      "gintoki sakata",
      "坂田銀時",
      "GFundz",
      "J.Lo",
      "Stupid Cat",
      "Boss",
      "Mr. Odd Jobs",
      "Gin-chan",
      "Levi Heichou",
      "Chainsaw-kun",
      "M3",
      "Future Gadget Lab Member #001",
      "Hououin Kyouma (鳳凰院凶真)",
      "White Yaksha",
      "white yaksha",
      "Straw Hat Luffy",
      "Pirate Hunter",
      "白夜叉",
    ]);

    assert.equal(aliases.length, 3);
    const names = aliases.map((a) => a.alias);
    // All noise rejected
    for (const bad of [
      "GFundz",
      "J.Lo",
      "Stupid Cat",
      "Boss",
      "Mr. Odd Jobs",
      "Gin-chan",
      "Levi Heichou",
      "Chainsaw-kun",
      "M3",
      "Future Gadget Lab Member #001",
      "Gintoki Sakata",
    ]) {
      assert.equal(names.includes(bad), false, `Expected '${bad}' to be filtered`);
    }
    // High-signal titles ranked first & trailing CJK gloss stripped
    assert.ok(names.includes("Pirate Hunter"));
    assert.ok(names.includes("White Yaksha"));
    assert.equal(
      aliases.find((a) => a.alias === "White Yaksha")?.aliasType,
      "title"
    );

    const nativeCheck = filterCharacterAliases("Rintarou Okabe", null, [
      "Hououin Kyouma (鳳凰院凶真)",
      "鳳凰院凶真",
    ]);
    assert.deepEqual(
      nativeCheck.map((a) => [a.alias, a.aliasType]),
      [
        ["Hououin Kyouma", "alternate"],
        ["鳳凰院凶真", "native"],
      ]
    );
  });

  it("prioritizes root entries in curated mode while permitting eligible sequels", () => {
    const rootWork = normalizeAniListNode(
      makeSampleAniListNode({
        id: 1,
        title: { english: "Root Entry", romaji: "Root Entry", native: null },
        relations: { edges: [] },
      }),
      "anime"
    );
    const seasonSequel = normalizeAniListNode(
      makeSampleAniListNode({
        id: 2,
        title: {
          english: "Root Entry Season 2",
          romaji: "Root Entry 2nd Season",
          native: null,
        },
        relations: {
          edges: [
            {
              relationType: "PREQUEL",
              node: {
                id: 999,
                type: "ANIME",
                format: "TV",
                title: { english: "Missing Root", romaji: null },
                siteUrl: "https://anilist.co/anime/999",
              },
            },
          ],
        },
      }),
      "anime"
    );
    const knownPrequelMovieSequel = normalizeAniListNode(
      makeSampleAniListNode({
        id: 3,
        title: { english: "Known Sequel Film", romaji: "Known Sequel Film", native: null },
        relations: {
          edges: [
            {
              relationType: "PREQUEL",
              node: {
                id: 154587,
                type: "ANIME",
                format: "TV",
                title: { english: "Frieren", romaji: null },
                siteUrl: "https://anilist.co/anime/154587",
              },
            },
          ],
        },
      }),
      "anime"
    );

    assert.equal(detectSequelInstallment(makeSampleAniListNode({
      title: { english: "Show Part 2", romaji: null, native: null },
    })).hasSeasonMarker, true);

    const curated = selectCuratedCandidates({
      candidates: [seasonSequel, rootWork, knownPrequelMovieSequel],
      limit: 2,
      includeSequels: false,
      existingAniListIds: new Set(["154587"]),
    });
    assert.deepEqual(
      curated.selected.map((c) => c.providerExternalId),
      ["1", "3"]
    );
    assert.deepEqual(
      curated.deferredSequels.map((d) => d.providerExternalId),
      ["2"]
    );

    const raw = selectCuratedCandidates({
      candidates: [seasonSequel, rootWork, knownPrequelMovieSequel],
      limit: 2,
      includeSequels: true,
      existingAniListIds: new Set(["154587"]),
    });
    assert.deepEqual(
      raw.selected.map((c) => c.providerExternalId),
      ["2", "1"]
    );
  });

  it("disambiguates colliding character slugs and emits safe genres ON CONFLICT", () => {
    const snap = makeEmptySnapshot();
    snap.characterSlugs.add("akira-sato");
    snap.charactersBySlug.set("akira-sato", {
      slug: "akira-sato",
      canonicalName: "Akira Sato",
      nativeName: "別キャラ",
    });
    const fresh = normalizeAniListNode(
      makeSampleAniListNode({
        genres: ["Brand New Genre"],
      }),
      "anime"
    );
    const dedup = deduplicateCandidates([fresh], snap);
    assert.equal(dedup.newCharacters.length, 1);
    assert.equal(dedup.newCharacters[0].slug, "akira-sato-kroma-s-test-story");
    const sql = generateStagedSql({
      provider: "anilist",
      category: "anime",
      dedup,
      snapshot: snap,
    });
    assert.ok(
      sql.includes(
        "INSERT INTO public.genres (slug, name) VALUES ('brand-new-genre', 'Brand New Genre') ON CONFLICT DO NOTHING;"
      )
    );
  });

  it("does not defer reported franchise roots due to OVA/special/Vol 0/retroactive prequels, while still deferring true sequels", () => {
    const roots: Array<{ label: string; node: AniListMediaNode }> = [
      {
        label: "Attack on Titan TV (No Regrets OVA 2014)",
        node: makeSampleAniListNode({
          id: 16498, type: "ANIME", format: "TV", startDate: { year: 2013, month: 4, day: 7 },
          title: { english: "Attack on Titan", romaji: "Shingeki no Kyojin", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 20811, type: "ANIME", format: "OVA", episodes: 2, startDate: { year: 2014, month: null, day: null }, title: { english: "Attack on Titan: No Regrets", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Attack on Titan Manga (Before the Fall NOVEL 2011)",
        node: makeSampleAniListNode({
          id: 53390, type: "MANGA", format: "MANGA", startDate: { year: 2009, month: 9, day: 9 },
          title: { english: "Attack on Titan", romaji: "Shingeki no Kyojin", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 73999, type: "MANGA", format: "NOVEL", chapters: 15, volumes: 3, startDate: { year: 2011, month: null, day: null }, title: { english: "Before the Fall", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Jujutsu Kaisen TV (JJK 0 Movie 2021)",
        node: makeSampleAniListNode({
          id: 113415, type: "ANIME", format: "TV", startDate: { year: 2020, month: 10, day: 3 },
          title: { english: "JUJUTSU KAISEN", romaji: "Jujutsu Kaisen", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 131573, type: "ANIME", format: "MOVIE", episodes: 1, startDate: { year: 2021, month: null, day: null }, title: { english: "JUJUTSU KAISEN 0", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Jujutsu Kaisen Manga (Vol 0 4ch/1vol)",
        node: makeSampleAniListNode({
          id: 101517, type: "MANGA", format: "MANGA", startDate: { year: 2018, month: 3, day: 5 },
          title: { english: "Jujutsu Kaisen", romaji: "Jujutsu Kaisen", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 105469, type: "MANGA", format: "MANGA", chapters: 4, volumes: 1, startDate: { year: 2017, month: null, day: null }, title: { english: "Jujutsu Kaisen 0", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "One Piece TV (MONSTERS ONA 2024)",
        node: makeSampleAniListNode({
          id: 21, type: "ANIME", format: "TV", startDate: { year: 1999, month: 10, day: 20 },
          title: { english: "ONE PIECE", romaji: "ONE PIECE", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 167404, type: "ANIME", format: "ONA", episodes: 1, startDate: { year: 2024, month: null, day: null }, title: { english: "MONSTERS", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "One Piece Manga (Monsters ONE_SHOT 1ch)",
        node: makeSampleAniListNode({
          id: 30013, type: "MANGA", format: "MANGA", startDate: { year: 1997, month: 7, day: 22 },
          title: { english: "One Piece", romaji: "ONE PIECE", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 125826, type: "MANGA", format: "ONE_SHOT", chapters: 1, volumes: null, startDate: { year: 1994, month: null, day: null }, title: { english: "Monsters", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Tokyo Ghoul TV (PINTO/JACK OVAs 2015)",
        node: makeSampleAniListNode({
          id: 20605, type: "ANIME", format: "TV", startDate: { year: 2014, month: 7, day: 4 },
          title: { english: "Tokyo Ghoul", romaji: "Tokyo Ghoul", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 21326, type: "ANIME", format: "OVA", episodes: 1, startDate: { year: 2015, month: null, day: null }, title: { english: "Tokyo Ghoul: [PINTO]", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "One-Punch Man TV (Road to Hero OVA 1ep)",
        node: makeSampleAniListNode({
          id: 21087, type: "ANIME", format: "TV", startDate: { year: 2015, month: 10, day: 5 },
          title: { english: "One-Punch Man", romaji: "One Punch Man", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 21386, type: "ANIME", format: "OVA", episodes: 1, startDate: { year: 2015, month: null, day: null }, title: { english: "Road to Hero", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Your lie in April TV (Moments OVA 2015)",
        node: makeSampleAniListNode({
          id: 20665, type: "ANIME", format: "TV", startDate: { year: 2014, month: 10, day: 10 },
          title: { english: "Your lie in April", romaji: "Shigatsu wa Kimi no Uso", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 21039, type: "ANIME", format: "OVA", episodes: 1, startDate: { year: 2015, month: null, day: null }, title: { english: "Moments", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Hunter x Hunter 2011 TV",
        node: makeSampleAniListNode({
          id: 11061, type: "ANIME", format: "TV", startDate: { year: 2011, month: 10, day: 2 },
          title: { english: "Hunter x Hunter (2011)", romaji: "HUNTER×HUNTER (2011)", native: null },
          relations: { edges: [] },
        }),
      },
      {
        label: "Hunter x Hunter Manga (Kurapika 2ch 2012 & Hisoka ONE_SHOT 2016)",
        node: makeSampleAniListNode({
          id: 30026, type: "MANGA", format: "MANGA", startDate: { year: 1998, month: 3, day: 3 },
          title: { english: "Hunter x Hunter", romaji: "HUNTER×HUNTER", native: null },
          relations: { edges: [
            { relationType: "PREQUEL", node: { id: 75996, type: "MANGA", format: "MANGA", chapters: 2, volumes: null, startDate: { year: 2012, month: null, day: null }, title: { english: "Kurapika's Memories", romaji: null }, siteUrl: null } },
            { relationType: "PREQUEL", node: { id: 103186, type: "MANGA", format: "ONE_SHOT", chapters: 1, volumes: null, startDate: { year: 2016, month: null, day: null }, title: { english: "Hisoka no Kako", romaji: null }, siteUrl: null } },
          ] },
        }),
      },
    ];

    for (const { label, node } of roots) {
      const info = detectSequelInstallment(node);
      assert.equal(info.hasSameTypePrequel, false, `Root falsely flagged as sequel: ${label}`);
      assert.equal(info.hasSeasonMarker, false, `Root falsely flagged with season marker: ${label}`);
    }

    const trueSequels: Array<{ label: string; node: AniListMediaNode }> = [
      {
        label: "Attack on Titan Season 2",
        node: makeSampleAniListNode({
          id: 20958, type: "ANIME", format: "TV", startDate: { year: 2017, month: 4, day: 1 },
          title: { english: "Attack on Titan Season 2", romaji: "Shingeki no Kyojin Season 2", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 16498, type: "ANIME", format: "TV", episodes: 25, startDate: { year: 2013, month: null, day: null }, title: { english: "Attack on Titan", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Naruto: Shippuden",
        node: makeSampleAniListNode({
          id: 1735, type: "ANIME", format: "TV", startDate: { year: 2007, month: 2, day: 15 },
          title: { english: "Naruto: Shippuden", romaji: "NARUTO: Shippuuden", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 20, type: "ANIME", format: "TV", episodes: 220, startDate: { year: 2002, month: null, day: null }, title: { english: "Naruto", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "Tokyo Ghoul:re",
        node: makeSampleAniListNode({
          id: 85611, type: "MANGA", format: "MANGA", startDate: { year: 2014, month: 10, day: 16 },
          title: { english: "Tokyo Ghoul:re", romaji: "Tokyo Ghoul:re", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 63327, type: "MANGA", format: "MANGA", chapters: 144, volumes: 14, startDate: { year: 2011, month: null, day: null }, title: { english: "Tokyo Ghoul", romaji: null }, siteUrl: null } }] },
        }),
      },
      {
        label: "JoJo Part 7",
        node: makeSampleAniListNode({
          id: 31706, type: "MANGA", format: "MANGA", startDate: { year: 2004, month: 1, day: 19 },
          title: { english: "JoJo's Bizarre Adventure: Part 7–Steel Ball Run", romaji: "Steel Ball Run", native: null },
          relations: { edges: [{ relationType: "PREQUEL", node: { id: 33009, type: "MANGA", format: "MANGA", chapters: 158, volumes: 17, startDate: { year: 1999, month: null, day: null }, title: { english: "Stone Ocean", romaji: null }, siteUrl: null } }] },
        }),
      },
    ];

    for (const { label, node } of trueSequels) {
      const info = detectSequelInstallment(node);
      assert.equal(info.hasSameTypePrequel, true, `True sequel missed: ${label}`);
    }
  });

  it("handles retroactive prequels and skips ambiguous chronology in verified relations", () => {
    const jjk = makeSampleAniListNode({
      id: 113415, type: "ANIME", format: "TV", startDate: { year: 2020, month: 10, day: 3 },
      title: { english: "JUJUTSU KAISEN", romaji: "Jujutsu Kaisen", native: null },
      relations: {
        edges: [
          { relationType: "PREQUEL", node: { id: 131573, type: "ANIME", format: "MOVIE", episodes: 1, startDate: { year: 2021, month: null, day: null }, title: { english: "JUJUTSU KAISEN 0", romaji: null }, siteUrl: null } },
          { relationType: "PREQUEL", node: { id: 999999, type: "ANIME", format: "TV", episodes: 12, startDate: { year: 2020, month: null, day: null }, title: { english: "Same Year Ambiguous", romaji: null }, siteUrl: null } },
          { relationType: "SEQUEL", node: { id: 888888, type: "ANIME", format: "TV", episodes: 12, startDate: null, title: { english: "Unknown Year Ambiguous", romaji: null }, siteUrl: null } },
        ],
      },
    });
    const res = mapAniListRelationsDetailed(jjk);
    assert.equal(res.relations.length, 1);
    assert.equal(res.relations[0].relationType, "prequel_to");
    assert.equal(res.relations[0].direction, "target_is_this"); // JJK 0 -> JJK
    assert.equal(res.ambiguous.length, 2);

    const flagged = classifyCharacterAliases("Rintarou Okabe", null, [
      "Hououin Kyouma (鳳凰院凶真)",
      "Okarin",
      "Rinta-kun",
      "M3",
      "Future Gadget Lab Member #001",
    ]);
    assert.ok(flagged.accepted.some((a) => a.alias === "Hououin Kyouma" && a.aliasType === "alternate"));
    assert.ok(flagged.accepted.some((a) => a.alias === "鳳凰院凶真" && a.aliasType === "native"));
    assert.ok(flagged.flagged.some((f) => f.alias === "Rinta-kun" && f.reason === "honorific_nickname"));
    assert.ok(flagged.flagged.some((f) => f.alias === "M3" && f.reason === "too_short_or_long"));
    assert.ok(flagged.flagged.some((f) => f.alias === "Future Gadget Lab Member #001" && f.reason === "code_or_symbol_noise"));
  });

  it("deduplicates shared entities and collapses reciprocal SOURCE/ADAPTATION in combined batches", () => {
    const snap = makeEmptySnapshot();
    const animeWork = normalizeAniListNode(
      makeSampleAniListNode({
        id: 200001,
        idMal: null,
        type: "ANIME",
        format: "TV",
        title: { english: "Test Franchise", romaji: "Test Franchise", native: null },
        relations: {
          edges: [
            {
              relationType: "SOURCE",
              node: {
                id: 300001,
                type: "MANGA",
                format: "MANGA",
                startDate: { year: 2019, month: null, day: null },
                title: { english: "Test Franchise", romaji: "Test Franchise" },
                siteUrl: "https://anilist.co/manga/300001",
              },
            },
          ],
        },
      }),
      "anime"
    );
    const mangaWork = normalizeAniListNode(
      makeSampleAniListNode({
        id: 300001,
        idMal: null,
        type: "MANGA",
        format: "MANGA",
        studios: { nodes: [] },
        staff: {
          edges: [
            {
              role: "Story & Art",
              node: {
                id: 500,
                name: { full: "Taro Yamada", native: "山田太郎" },
                siteUrl: "https://anilist.co/staff/500",
              },
            },
          ],
        },
        title: { english: "Test Franchise", romaji: "Test Franchise", native: null },
        relations: {
          edges: [
            {
              relationType: "ADAPTATION",
              node: {
                id: 200001,
                type: "ANIME",
                format: "TV",
                startDate: { year: 2022, month: null, day: null },
                title: { english: "Test Franchise", romaji: "Test Franchise" },
                siteUrl: "https://anilist.co/anime/200001",
              },
            },
          ],
        },
      }),
      "manga"
    );

    const dedup = deduplicateCandidates([animeWork, mangaWork], snap);
    assert.equal(dedup.newCandidates.length, 2);
    assert.equal(dedup.newCandidates[0].assignedSlug, "test-franchise");
    assert.equal(dedup.newCandidates[0].assignedEditionCode, "ANM · 016");
    assert.equal(dedup.newCandidates[1].assignedSlug, "test-franchise-manga");
    assert.equal(dedup.newCandidates[1].assignedEditionCode, "MNG · 017");

    // Shared creator (staff-500) and character (character-700) inserted ONCE, linked TWICE
    assert.equal(dedup.newCreators.length, 1);
    assert.equal(dedup.proposedSqlRowCounts.work_creators, 2);
    assert.equal(dedup.newCharacters.length, 1);
    assert.equal(dedup.proposedSqlRowCounts.work_characters, 2);

    // Reciprocal SOURCE + ADAPTATION collapses to exactly ONE edge (anime -> manga)
    assert.equal(dedup.proposedRelations.length, 1);
    assert.equal(dedup.proposedRelations[0].sourceSlug, "test-franchise");
    assert.equal(dedup.proposedRelations[0].targetSlug, "test-franchise-manga");
    assert.equal(dedup.proposedRelations[0].relationType, "adaptation_of");

    const sql = generateStagedSql({
      provider: "anilist",
      category: "anime",
      categories: ["anime", "manga"],
      dedup,
      snapshot: snap,
    });
    assert.ok(sql.includes("(ANILIST / anime + manga)"));
    assert.ok(sql.includes("\nBEGIN;\n"));
    assert.ok(sql.trimEnd().endsWith("COMMIT;"));
  });

  it("cleans character summaries of AniList Markdown, links, broken URL fragments, spoilers, and mid-word cuts", () => {
    const erenRaw =
      "__Affiliation:__ 104th Trainees Squad, Survey Corps\nEren was born to [Carla](https://anilist.co/character/62475/Yeager-Carla) and [Grisha Yeager](https://anilist.co/character/62477/Yeager-Grisha) in Shiganshina District within the southern region of Wall Maria. He grew up in the town with his parents and foster sister Mikasa.";
    const erenClean = cleanCharacterSummary(erenRaw, 320);
    assert.ok(erenClean);
    assert.equal(erenClean.includes("__"), false);
    assert.equal(erenClean.includes("]("), false);
    assert.equal(erenClean.includes("https://"), false);
    assert.ok(erenClean.includes("Affiliation: 104th Trainees Squad, Survey Corps."));
    assert.ok(erenClean.includes("Carla and Grisha Yeager"));
    assert.ok(/[.!?…]$/.test(erenClean));

    const mikasaBroken =
      "__Position:__ 104th Training Corps, Survey Corps\n**Species:** Human\n__Relatives:__ [Carla Yaeger](https://anilist.co/cha";
    const mikasaClean = cleanCharacterSummary(mikasaBroken, 320);
    assert.ok(mikasaClean);
    assert.equal(mikasaClean.includes("https://"), false);
    assert.equal(mikasaClean.includes("anilist.co"), false);
    assert.equal(mikasaClean.includes("__"), false);
    assert.equal(mikasaClean.includes("**"), false);
    assert.ok(mikasaClean.includes("Carla Yaeger"));

    const robinSpoilers =
      "__Position:__ Archaeologist\n__Devil Fruit:__ ~!Hana Hana no Mi!~\n__Devil Fruit Type:__ ~!Paramecia!~\n__Combat Style:__ Water Breathing & ~!Sun Breathing!~\nRobin is the seventh member of the Straw Hat Crew. She has survived since childhood with a sharp intellect and unwavering loyalty.";
    const robinClean = cleanCharacterSummary(robinSpoilers, 320);
    assert.ok(robinClean);
    assert.equal(robinClean.includes("Devil Fruit:"), false);
    assert.equal(robinClean.includes("Devil Fruit Type:"), false);
    assert.equal(robinClean.includes("&."), false);
    assert.ok(robinClean.includes("Combat Style: Water Breathing."));
    assert.ok(robinClean.includes("Robin is the seventh member"));

    const longSummary =
      "Saitama is an ordinary-looking man who trained rigorously for three years until he became overwhelmingly strong. Unfortunately, defeating every monster in a single punch has left him deeply bored and searching for a genuine challenge. Along the way he meets the cyborg Genos and registers reluctantly with the Hero Association as a C-Class hero while chasing grocery sales.";
    const truncClean = cleanCharacterSummary(longSummary, 240);
    assert.ok(truncClean);
    assert.ok(truncClean.length <= 240);
    assert.equal(truncClean.endsWith("."), true);
    assert.equal(truncClean.includes("Along the way"), false);
  });

  it("decodes named, decimal, and hex HTML entities in titles, taglines, synopses, and character summaries", () => {
    assert.equal(
      decodeHtmlEntities("&ldquo;AVERAGE,&rdquo; &lsquo;Hero&rsquo; &mdash; 1&#8217;s &#x2019;ok&apos; &amp; &quot;good&quot;"),
      "“AVERAGE,” ‘Hero’ — 1’s ’ok' & \"good\""
    );
    const node = makeSampleAniListNode({
      title: {
        english: "Saitama&rsquo;s &ldquo;AVERAGE,&rdquo; Tale",
        romaji: "Saitama",
        native: "サイタマ",
      },
      description:
        'In this new action-comedy, everything about a young man named Saitama screams "AVERAGE,&rdquo; from his lifeless expression, to his bald head, to his unimpressive physique. However, this average-looking fellow doesn&#x2019;t have your average problem.',
      characters: {
        edges: [
          {
            role: "MAIN",
            node: {
              id: 73935,
              name: {
                full: "Saitama",
                native: "サイタマ",
                alternative: ["The &ldquo;One-Punch&rdquo; Hero"],
              },
              description: "Strongest &ldquo;hero&rdquo; alive&#8212;for fun.",
              siteUrl: "https://anilist.co/character/73935",
            },
          },
        ],
      },
    });
    const cand = normalizeAniListNode(node, "manga");
    assert.equal(cand.title, "Saitama’s “AVERAGE,” Tale");
    assert.equal(cand.tagline?.includes("&rdquo;"), false);
    assert.equal(cand.synopsis?.includes("&rdquo;"), false);
    assert.equal(cand.synopsis?.includes("&#x2019;"), false);
    assert.ok(cand.synopsis?.includes("“") || cand.synopsis?.includes("”"));
    assert.ok(cand.synopsis?.includes("doesn’t"));
    assert.equal(cand.characters[0].summary, "Strongest “hero” alive—for fun.");
    assert.equal(validateCandidate(cand).warnings.length, 0);
  });

  it("extracts complete taglines without breaking on initials, acronyms, abbreviations, or ellipses", () => {
    const onePiece =
      "As a child, Monkey D. Luffy was inspired to become a pirate by listening to the tales of the buccaneer Shanks. Years later, he sets out to sea.";
    assert.equal(
      deriveTagline(onePiece),
      "As a child, Monkey D. Luffy was inspired to become a pirate by listening to the tales of the buccaneer Shanks."
    );

    const mha =
      "Becoming a hero would mean learning to use your power at U.A. High! Izuku Midoriya was born Quirkless.";
    assert.equal(splitSentences(mha).length, 2);
    assert.equal(
      deriveTagline(mha),
      "Becoming a hero would mean learning to use your power at U.A. High!"
    );

    const drStone =
      "Dr. Stone explores civilization rebuilt from scratch. Senku wakes up thousands of years later.";
    assert.equal(
      splitSentences(drStone)[0],
      "Dr. Stone explores civilization rebuilt from scratch."
    );

    const jjk =
      'A boy fights... for "the right death." Hardship, regret, shame become Curses that lurk in everyday life.';
    assert.equal(splitSentences(jjk)[0], 'A boy fights... for "the right death."');
    assert.equal(
      deriveTagline(jjk),
      'A boy fights... for "the right death." Hardship, regret, shame become Curses that lurk in everyday life.'
    );

    const opm =
      'In this new action-comedy, everything about a young man named Saitama screams "AVERAGE,” from his lifeless expression, to his bald head, to his unimpressive physique. However, he wins every fight in one punch.';
    assert.equal(
      deriveTagline(opm),
      'In this new action-comedy, everything about a young man named Saitama screams "AVERAGE,” from his lifeless expression, to his bald head, to his unimpressive physique.'
    );
  });

  it("never inherits work origin_country for creator nationality (regression: Seong-Hu Park)", () => {
    const jjk = makeSampleAniListNode({
      id: 113415,
      countryOfOrigin: "JP",
      title: { english: "JUJUTSU KAISEN", romaji: "Jujutsu Kaisen", native: "呪術廻戦" },
      staff: {
        edges: [
          {
            role: "Director",
            node: {
              id: 123074,
              name: { full: "Seong-Hu Park", native: "박성후" },
              siteUrl: "https://anilist.co/staff/123074",
            },
          },
          {
            role: "Original Creator",
            node: {
              id: 125415,
              name: { full: "Gege Akutami", native: "芥見下々" },
              country: "JP",
              siteUrl: "https://anilist.co/staff/125415",
            },
          },
          {
            role: "Music",
            node: {
              id: 125416,
              name: { full: "Invalid Code Composer", native: null },
              country: "KOR",
              siteUrl: "https://anilist.co/staff/125416",
            },
          },
        ],
      },
    });

    const cand = normalizeAniListNode(jjk, "anime");
    const park = cand.creators.find((c) => c.slug === "seong-hu-park");
    const gege = cand.creators.find((c) => c.slug === "gege-akutami");
    const invalid = cand.creators.find((c) => c.slug === "invalid-code-composer");
    assert.ok(park);
    assert.equal(park.country, null);
    assert.equal(gege?.country, "JP");
    assert.equal(invalid?.country, null);
  });

  it("flags questionable joke nicknames and unverified aliases while keeping verified types", () => {
    const tanjirou = classifyCharacterAliases("Tanjirou Kamado", "竈門炭治郎", [
      "Gonpachiro Kamaboko",
      "Gengo Shakariki",
      "Jangoro Amado",
      "Tangoro Hamado",
    ]);
    assert.equal(tanjirou.accepted.length, 0);
    assert.equal(tanjirou.flagged.length, 4);

    const megumi = classifyCharacterAliases("Megumi Fushiguro", "伏黒恵", [
      "Sea Urchin Head",
    ]);
    assert.equal(megumi.accepted.length, 0);
    assert.equal(megumi.flagged[0].reason, "questionable_or_joke_nickname");

    const kurapika = classifyCharacterAliases("Kurapika", "クラピカ", [
      "Chain Bastard",
    ]);
    assert.equal(kurapika.accepted.length, 0);
    assert.equal(kurapika.flagged[0].reason, "questionable_or_joke_nickname");

    const sanji = classifyCharacterAliases("Sanji", "サンジ", [
      "Curly Eyebrows",
      "Ero Cook",
    ]);
    assert.equal(sanji.accepted.length, 0);
    assert.equal(sanji.flagged.length, 2);

    const eren = classifyCharacterAliases("Eren Yeager", "エレン・イェーガー", [
      "Eren Jaeger",
      "Shi ni Isogi Yarou",
      "死に急ぎ野郎",
    ]);
    assert.deepEqual(
      eren.accepted.map((a) => [a.alias, a.aliasType]),
      [["Eren Jaeger", "romanization"]]
    );
    assert.equal(eren.flagged.length, 2);
    assert.ok(eren.flagged.some((f) => f.alias === "Shi ni Isogi Yarou"));
    assert.ok(eren.flagged.some((f) => f.alias === "死に急ぎ野郎"));

    const killua = classifyCharacterAliases("Killua Zoldyck", "キルア=ゾルディック", [
      "Kil",
      "Kill",
    ]);
    assert.equal(killua.accepted.length, 0);
    assert.equal(killua.flagged.length, 2);
    assert.ok(killua.flagged.every((f) => f.reason === "diminutive_or_clipping"));

    const bakugou = classifyCharacterAliases("Katsuki Bakugou", "爆豪勝己", [
      "Katsuki Bakugo",
      "Kacchan (かっちゃん)",
    ]);
    assert.deepEqual(
      bakugou.accepted.map((a) => [a.alias, a.aliasType]),
      [["Katsuki Bakugo", "romanization"]]
    );
    assert.equal(bakugou.flagged.length, 2);
    assert.ok(bakugou.flagged.some((f) => f.alias === "かっちゃん"));
    assert.ok(bakugou.flagged.some((f) => f.alias === "Kacchan"));

    const deku = classifyCharacterAliases("Izuku Midoriya", "緑谷出久", [
      "Young Midoriya",
    ]);
    assert.equal(deku.accepted.length, 0);
    assert.equal(deku.flagged[0].reason, "form_of_address");
  });

  it("loads offline catalog snapshot from local seeds without Supabase or .env.local", () => {
    const snap = loadOfflineSeedCatalogSnapshot();
    assert.equal(snap.worksBySlug.size, 107);
    let workExtCount = 0;
    for (const k of snap.worksByExtId.keys()) {
      if (k) workExtCount++;
    }
    assert.equal(workExtCount, 135);
    assert.equal(snap.genreSlugs.size, 36);
    assert.equal(snap.creatorSlugs.size, 78);
    assert.equal(snap.orgSlugs.size, 21);
    assert.equal(snap.characterSlugs.size, 9);
    assert.equal(snap.verifiedConnKeys.size, 42);
    assert.equal(snap.highestEditionByCategory.get("anime"), 15);
    assert.equal(snap.highestEditionByCategory.get("manga"), 16);
    assert.ok(snap.worksByExtId.has("anilist::5114"));
    assert.ok(snap.worksByExtId.has("anilist::105778"));
    assert.ok(snap.worksByExtId.has("anilist::30002"));
    assert.ok(snap.orgSlugs.has("madhouse"));
    assert.ok(snap.orgSlugs.has("bones"));
    assert.ok(snap.orgSlugs.has("toei-animation"));
    assert.ok(snap.internalTablesStatus.every((s) => s.accessible === false && s.httpStatus === 0));
  });

  it("excludes editorial cleanup aliases while preserving Saitama's official-title pair and Mikasa's full opening sentence", () => {
    const light = classifyCharacterAliases("Light Yagami", "夜神月", ["Light Asahi"]);
    assert.equal(light.accepted.length, 0);
    assert.deepEqual(
      light.flagged.map((f) => [f.alias, f.reason]),
      [["Light Asahi", "unverified_alternate_for_editorial_review"]]
    );

    const nami = classifyCharacterAliases("Nami", "ナミ", ["O-Nami"]);
    assert.equal(nami.accepted.length, 0);
    assert.deepEqual(
      nami.flagged.map((f) => [f.alias, f.reason]),
      [["O-Nami", "honorific_nickname"]]
    );

    const inosuke = classifyCharacterAliases("Inosuke Hashibira", "嘴平伊之助", ["The Boar"]);
    assert.equal(inosuke.accepted.length, 0);
    assert.deepEqual(
      inosuke.flagged.map((f) => [f.alias, f.reason]),
      [["The Boar", "unverified_alternate_for_editorial_review"]]
    );

    const luffy = classifyCharacterAliases("Luffy Monkey", "モンキー・D・ルフィ", [
      "Monkey D. Rufy",
      "Mugiwara no Luffy",
      "Straw Hat Luffy",
    ]);
    assert.deepEqual(
      luffy.accepted.map((a) => [a.alias, a.aliasType]),
      [
        ["Mugiwara no Luffy", "alternate"],
        ["Straw Hat Luffy", "alternate"],
      ]
    );
    assert.deepEqual(
      luffy.flagged.map((f) => [f.alias, f.reason]),
      [["Monkey D. Rufy", "unverified_alternate_for_editorial_review"]]
    );

    const saitama = classifyCharacterAliases("Saitama", "サイタマ", ["Hagemanto (ハゲマント)"]);
    assert.deepEqual(
      saitama.accepted.map((a) => [a.alias, a.aliasType]),
      [
        ["ハゲマント", "native"],
        ["Hagemanto", "alternate"],
      ]
    );

    const mikasaRaw =
      "__Position:__ 104th Training Corps, Survey Corps\n__Relatives:__ Birth Mother, Birth Father, Grisha Yaeger (Foster Father), Carla Yaeger (Foster Mother), Eren Yeager (Foster Brother)\nMikasa is Eren Yaeger's foster sister and mutual childhood friend of Armin Arlert, living with the two of them in Shiganshina District within Wall Maria.";
    const mikasaClean = cleanCharacterSummary(mikasaRaw, 360);
    assert.ok(mikasaClean);
    assert.ok(mikasaClean.includes("(Foster Brother)."));
    assert.equal(mikasaClean.endsWith("within Wall Maria."), true);
    assert.equal(mikasaClean.includes("…"), false);

    // Preserve word-boundary ellipsis fallback when a single sentence exceeds maxLength
    const mikasaTight = cleanCharacterSummary(mikasaRaw, 150);
    assert.ok(mikasaTight);
    assert.ok(mikasaTight.length <= 150);
    assert.equal(mikasaTight.endsWith("…"), true);
  });

  it("deduplicates exact same-category slug matches while permitting cross-category counterparts", () => {
    const snap = makeEmptySnapshot();
    const existingAot = {
      id: "uuid-aot",
      slug: "attack-on-titan",
      categorySlug: "anime",
      title: "Attack on Titan",
      originalTitle: "進撃の巨人",
      editionCode: "ANM · 016",
      releaseYear: 2013,
      normalizedTitles: [normalizeTitleKey("Attack on Titan"), normalizeTitleKey("進撃の巨人")],
    };
    snap.worksById.set(existingAot.id, existingAot);
    snap.worksBySlug.set(existingAot.slug, existingAot);

    const sameCatDiffExt = normalizeAniListNode(
      makeSampleAniListNode({
        id: 555555,
        idMal: null,
        type: "ANIME",
        format: "TV",
        startDate: { year: 2013, month: 4, day: 7 },
        title: {
          english: "Attack on Titan",
          romaji: "Shingeki no Kyojin",
          native: "進撃の巨人",
        },
      }),
      "anime"
    );
    const crossCatCounterpart = normalizeAniListNode(
      makeSampleAniListNode({
        id: 666666,
        idMal: null,
        type: "MANGA",
        format: "MANGA",
        startDate: { year: 2009, month: 9, day: 9 },
        title: {
          english: "Attack on Titan",
          romaji: "Shingeki no Kyojin",
          native: "進撃の巨人",
        },
      }),
      "manga"
    );

    const dedup = deduplicateCandidates([sameCatDiffExt, crossCatCounterpart], snap);
    assert.equal(dedup.existingDuplicates.length, 1);
    assert.equal(dedup.existingDuplicates[0].matchedWork?.slug, "attack-on-titan");
    assert.equal(
      dedup.existingDuplicates[0].matchedWork?.matchedBy,
      "slug:attack-on-titan"
    );
    assert.equal(dedup.newCandidates.length, 1);
    assert.equal(dedup.newCandidates[0].assignedSlug, "attack-on-titan-manga");
    assert.equal(dedup.newCandidates[0].assignedEditionCode, "MNG · 017");
  });

  it("keeps already-indexed works for relation/duplicate tracking without consuming new-candidate limit slots", () => {
    const existingHit = normalizeAniListNode(
      makeSampleAniListNode({
        id: 154587,
        title: { english: "Frieren", romaji: "Sousou no Frieren", native: null },
        relations: { edges: [] },
      }),
      "anime"
    );
    const newA = normalizeAniListNode(
      makeSampleAniListNode({
        id: 1001,
        title: { english: "Fresh Entry A", romaji: "Fresh Entry A", native: null },
        relations: { edges: [] },
      }),
      "anime"
    );
    const newB = normalizeAniListNode(
      makeSampleAniListNode({
        id: 1002,
        title: { english: "Fresh Entry B", romaji: "Fresh Entry B", native: null },
        relations: { edges: [] },
      }),
      "anime"
    );
    const newC = normalizeAniListNode(
      makeSampleAniListNode({
        id: 1003,
        title: { english: "Fresh Entry C", romaji: "Fresh Entry C", native: null },
        relations: { edges: [] },
      }),
      "anime"
    );

    const res = selectCuratedCandidates({
      candidates: [existingHit, newA, newB, newC],
      limit: 2,
      includeSequels: false,
      existingAniListIds: new Set(["154587"]),
      existingSlugsByCategory: new Set(["anime::frieren-beyond-journeys-end"]),
      existingTitleKeysByCategory: new Set(),
    });
    assert.deepEqual(
      res.selected.map((c) => c.providerExternalId),
      ["154587", "1001", "1002"]
    );
  });

  it("isolates MyAnimeList IDs by category so Death Note manga does not collide with One Piece anime", () => {
    const snap = makeEmptySnapshot();
    const onePieceRef = {
      id: "uuid-one-piece",
      slug: "one-piece",
      categorySlug: "anime",
      title: "ONE PIECE",
      originalTitle: "ONE PIECE",
      editionCode: "ANM · 023",
      releaseYear: 1999,
      normalizedTitles: [normalizeTitleKey("ONE PIECE")],
    };
    const deathNoteAnimeRef = {
      id: "uuid-death-note",
      slug: "death-note",
      categorySlug: "anime",
      title: "Death Note",
      originalTitle: "DEATH NOTE",
      editionCode: "ANM · 019",
      releaseYear: 2006,
      normalizedTitles: [normalizeTitleKey("Death Note")],
    };
    snap.worksById.set(onePieceRef.id, onePieceRef);
    snap.worksBySlug.set(onePieceRef.slug, onePieceRef);
    // Simulate legacy bare MAL ID '21' on One Piece anime
    snap.worksByExtId.set(makeWorkExtLookupKey("mal", "21", "anime"), onePieceRef);
    snap.worksByExtId.set("anilist::21", onePieceRef);
    snap.worksById.set(deathNoteAnimeRef.id, deathNoteAnimeRef);
    snap.worksBySlug.set(deathNoteAnimeRef.slug, deathNoteAnimeRef);
    snap.worksByExtId.set("anilist::1535", deathNoteAnimeRef);

    const deathNoteManga = normalizeAniListNode(
      makeSampleAniListNode({
        id: 30021,
        idMal: 21,
        type: "MANGA",
        format: "MANGA",
        studios: { nodes: [] },
        startDate: { year: 2003, month: 12, day: 1 },
        endDate: { year: 2006, month: 5, day: 15 },
        title: {
          english: "Death Note",
          romaji: "DEATH NOTE",
          native: "DEATH NOTE",
        },
        relations: {
          edges: [
            {
              relationType: "ADAPTATION",
              node: {
                id: 1535,
                type: "ANIME",
                format: "TV",
                startDate: { year: 2006, month: null, day: null },
                title: { english: "Death Note", romaji: "DEATH NOTE" },
                siteUrl: "https://anilist.co/anime/1535",
              },
            },
          ],
        },
      }),
      "manga"
    );

    const malExt = deathNoteManga.externalIdentifiers.find((e) => e.provider === "mal");
    assert.equal(malExt?.externalId, "manga-21");
    assert.equal(malExt?.externalUrl, "https://myanimelist.net/manga/21");

    const dedup = deduplicateCandidates([deathNoteManga], snap);
    assert.equal(dedup.existingDuplicates.length, 0);
    assert.equal(dedup.newCandidates.length, 1);
    assert.equal(dedup.newCandidates[0].assignedSlug, "death-note-manga");
    assert.equal(dedup.proposedRelations.length, 1);
    assert.equal(dedup.proposedRelations[0].sourceSlug, "death-note");
    assert.equal(dedup.proposedRelations[0].targetSlug, "death-note-manga");
    assert.equal(dedup.proposedRelations[0].relationType, "adaptation_of");
  });

  it("still deduplicates same-category MAL IDs even when AniList ID is unknown", () => {
    const snap = makeEmptySnapshot();
    const onePieceRef = {
      id: "uuid-one-piece",
      slug: "one-piece",
      categorySlug: "anime",
      title: "ONE PIECE",
      originalTitle: "ONE PIECE",
      editionCode: "ANM · 023",
      releaseYear: 1999,
      normalizedTitles: [normalizeTitleKey("ONE PIECE")],
    };
    snap.worksById.set(onePieceRef.id, onePieceRef);
    snap.worksBySlug.set(onePieceRef.slug, onePieceRef);
    snap.worksByExtId.set(makeWorkExtLookupKey("mal", "21", "anime"), onePieceRef);

    const sameCatMalDup = normalizeAniListNode(
      makeSampleAniListNode({
        id: 987654,
        idMal: 21,
        type: "ANIME",
        format: "TV",
        title: {
          english: "One Piece Alternate Listing",
          romaji: "One Piece Alternate Listing",
          native: null,
        },
        relations: { edges: [] },
      }),
      "anime"
    );

    const dedup = deduplicateCandidates([sameCatMalDup], snap);
    assert.equal(dedup.newCandidates.length, 0);
    assert.equal(dedup.existingDuplicates.length, 1);
    assert.equal(dedup.existingDuplicates[0].matchedWork?.slug, "one-piece");
    assert.equal(dedup.existingDuplicates[0].matchedWork?.matchedBy, "mal:anime-21");
  });

  it("flags bare single-word generic title nouns for editorial review", () => {
    const cases: Array<[string, string | null, string]> = [
      ["Karma Akabane", "赤羽業", "Knight"],
      ["Kaguya Shinomiya", "四宮かぐや", "Demon"],
      ["Yuu Ishigami", "石上優", "Captain"],
      ["Canute Svenson", "クヌート", "Prince"],
    ];
    for (const [name, nativeName, alias] of cases) {
      const res = classifyCharacterAliases(name, nativeName, [alias]);
      assert.equal(res.accepted.length, 0, `Expected '${alias}' to be flagged`);
      assert.deepEqual(
        res.flagged.map((f) => [f.alias, f.reason]),
        [[alias, "unverified_alternate_for_editorial_review"]]
      );
    }
    // Multi-word titles remain accepted
    const ok = classifyCharacterAliases("Gintoki Sakata", "坂田銀時", ["White Yaksha"]);
    assert.deepEqual(
      ok.accepted.map((a) => [a.alias, a.aliasType]),
      [["White Yaksha", "title"]]
    );
  });

  it("normalizes TMDB movies and TV series with clean genres, roles, durations, characters, and IDs", () => {
    const movie = normalizeTmdbMovie({
      id: 157336,
      title: "Interstellar",
      original_title: "Interstellar",
      original_language: "en",
      release_date: "2014-11-05",
      runtime: 169,
      status: "Released",
      vote_average: 8.44,
      popularity: 182.4,
      tagline: "Mankind was born on Earth. It was never meant to die here.",
      overview: "A team of explorers travel through a wormhole in space.",
      genres: [
        { id: 12, name: "Adventure" },
        { id: 18, name: "Drama" },
        { id: 878, name: "Science Fiction" },
        { id: 36, name: "History" },
        { id: 10770, name: "TV Movie" },
      ],
      production_companies: [
        { id: 923, name: "Legendary Pictures", origin_country: "US" },
        { id: 999, name: "Production I.G", origin_country: "JP" },
      ],
      credits: {
        crew: [
          { id: 525, name: "Christopher  Nolan", job: "Director" },
          { id: 525, name: "Christopher Nolan", job: "Screenplay" },
          { id: 947, name: "Hans Zimmer", job: "Original Music Composer" },
        ],
        cast: [
          { id: 10297, name: "Matthew McConaughey", character: "Joseph Cooper (voice)", order: 0 },
          { id: 1810, name: "Anne Hathaway", character: "Amelia Brand", order: 1 },
          { id: 1, name: "Extra Guy", character: "Guard", order: 2 },
          { id: 2, name: "Narrator", character: "Narrator", order: 3 },
          { id: 3, name: "Jessica Chastain", character: "Murphy Cooper / Old Murph", order: 4 },
        ],
      },
      external_ids: {
        imdb_id: "tt0816692",
        wikidata_id: "Q13417189",
      },
    });

    assert.equal(movie.categorySlug, "movies");
    assert.equal(movie.providerExternalId, "movie-157336");
    assert.equal(movie.durationOrLength, "169 min");
    assert.equal(movie.ratingScore, 8.4);
    assert.equal(movie.status, "completed");
    assert.deepEqual(
      movie.genres.map((g) => g.slug),
      ["adventure", "drama", "sci-fi", "historical"]
    );
    assert.deepEqual(
      movie.creators.map((c) => [c.name, c.role, c.country]),
      [
        ["Christopher Nolan", "director", null],
        ["Christopher Nolan", "writer", null],
        ["Hans Zimmer", "composer", null],
      ]
    );
    assert.deepEqual(
      movie.characters.map((ch) => ch.canonicalName),
      ["Joseph Cooper", "Amelia Brand", "Murphy Cooper"]
    );
    assert.deepEqual(
      movie.externalIdentifiers.map((e) => [e.provider, e.externalId]),
      [
        ["tmdb", "movie-157336"],
        ["imdb", "tt0816692"],
        ["wikidata", "Q13417189"],
      ]
    );
    assert.equal(validateCandidate(movie).valid, true);

    const tv = normalizeTmdbTv({
      id: 87108,
      name: "Chernobyl",
      original_name: "Chernobyl",
      original_language: "en",
      origin_country: ["US"],
      first_air_date: "2019-05-06",
      last_air_date: "2019-06-03",
      in_production: false,
      number_of_seasons: 1,
      number_of_episodes: 5,
      type: "Miniseries",
      status: "Ended",
      vote_average: 8.68,
      popularity: 71.2,
      tagline: "What is the cost of lies?",
      overview: "In April 1986, a massive explosion strikes the Chernobyl nuclear power plant.",
      genres: [
        { id: 18, name: "Drama" },
        { id: 10765, name: "Sci-Fi & Fantasy" },
      ],
      created_by: [{ id: 35796, name: "Craig Mazin" }],
      networks: [{ id: 49, name: "HBO", origin_country: "US" }],
      aggregate_credits: {
        cast: [
          { id: 10, name: "Jared Harris", roles: [{ character: "Valery Legasov" }], order: 0 },
          { id: 11, name: "Self", roles: [{ character: "Himself" }], order: 1 },
        ],
      },
      external_ids: {
        imdb_id: "tt7366338",
        wikidata_id: "Q48741246",
      },
    });

    assert.equal(tv.categorySlug, "tv-series");
    assert.equal(tv.providerExternalId, "tv-87108");
    assert.equal(tv.durationOrLength, "Miniseries · 5 Episodes");
    assert.equal(tv.endYear, null);
    assert.equal(tv.attributes.sourceFormat, "MINISERIES");
    assert.deepEqual(tv.genres.map((g) => g.slug), ["drama", "sci-fi", "fantasy"]);
    assert.equal(tv.creators[0].role, "showrunner");
    assert.equal(tv.organizations[0].orgType, "network");
    assert.deepEqual(tv.characters.map((ch) => ch.canonicalName), ["Valery Legasov"]);
    assert.equal(validateCandidate(tv).valid, true);
    assert.equal(cleanTmdbCharacterName("Waitress"), null);
    assert.equal(cleanTmdbCharacterName("Tony Stark (uncredited)"), "Tony Stark");
    assert.deepEqual(
      mapTmdbGenres([{ id: 10759, name: "Action & Adventure" }]).map((g) => g.slug),
      ["action", "adventure"]
    );
  });

  it("isolates TMDB IDs by category, deduplicates wikidata IDs, reuses normalized org names, and links collection sequels", () => {
    const snap = makeEmptySnapshot();
    snap.categorySlugToId.set("movies", 3);
    snap.categorySlugToId.set("tv-series", 4);
    snap.categoryShortCode.set("movies", "FLM");
    snap.categoryShortCode.set("tv-series", "TVS");
    snap.highestEditionByCategory.set("movies", 17);
    snap.highestEditionByCategory.set("tv-series", 13);

    const existingMovie = {
      id: "uuid-dune-1",
      slug: "dune-part-one",
      categorySlug: "movies",
      title: "Dune: Part One",
      originalTitle: "Dune",
      editionCode: "FLM · 005",
      releaseYear: 2021,
      normalizedTitles: [normalizeTitleKey("Dune: Part One"), normalizeTitleKey("Dune")],
    };
    snap.worksById.set(existingMovie.id, existingMovie);
    snap.worksBySlug.set(existingMovie.slug, existingMovie);
    snap.worksByExtId.set("wikidata::Q60834962", existingMovie);
    snap.worksByExtId.set(makeWorkExtLookupKey("tmdb", "movie-100", "movies"), existingMovie);

    const existingMovieSameTmdbId = normalizeTmdbMovie({
      id: 438631,
      title: "Dune",
      original_language: "en",
      release_date: "2021-09-15",
      runtime: 155,
      status: "Released",
      vote_average: 7.8,
      overview: "Paul Atreides arrives on Arrakis.",
      genres: [{ id: 878, name: "Science Fiction" }],
      external_ids: { wikidata_id: "Q60834962" },
    });

    const collection = {
      id: 726871,
      name: "Dune Collection",
      parts: [
        { id: 438631, title: "Dune", release_date: "2021-09-15" },
        { id: 693134, title: "Dune: Part Two", release_date: "2024-02-27" },
        { id: 999999, title: "Dune: Messiah", release_date: "2026-12-18" },
      ],
    };

    const partTwo = normalizeTmdbMovie(
      {
        id: 693134,
        title: "Dune: Part Two",
        original_language: "en",
        release_date: "2024-02-27",
        runtime: 166,
        status: "Released",
        vote_average: 8.2,
        overview: "Paul unites with the Fremen.",
        genres: [{ id: 878, name: "Science Fiction" }],
        production_companies: [{ id: 10, name: "Production I.G", origin_country: "JP" }],
        belongs_to_collection: { id: 726871, name: "Dune Collection" },
        external_ids: { imdb_id: "tt15239678" },
      },
      collection
    );

    const tvSameNumericId = normalizeTmdbTv({
      id: 100,
      name: "Unrelated TV Show",
      original_language: "en",
      first_air_date: "2020-01-01",
      number_of_seasons: 2,
      number_of_episodes: 16,
      status: "Ended",
      vote_average: 8.0,
      overview: "Completely unrelated TV series sharing numeric ID 100.",
      genres: [{ id: 18, name: "Drama" }],
      external_ids: {},
    });

    const unindexedSequel = normalizeTmdbMovie(
      {
        id: 999999,
        title: "Dune: Messiah",
        original_language: "en",
        release_date: "2026-12-18",
        runtime: 150,
        status: "Post Production",
        vote_average: 8.0,
        overview: "Third film in the Dune collection.",
        genres: [{ id: 878, name: "Science Fiction" }],
        belongs_to_collection: { id: 726871, name: "Dune Collection" },
        external_ids: {},
      },
      {
        id: 726871,
        name: "Dune Collection",
        parts: [
          { id: 111111, title: "Unknown Earlier Film", release_date: "2020-01-01" },
          { id: 999999, title: "Dune: Messiah", release_date: "2026-12-18" },
        ],
      }
    );

    const curated = selectCuratedTmdbCandidates({
      candidates: [unindexedSequel, existingMovieSameTmdbId, partTwo, tvSameNumericId],
      limit: 2,
      includeSequels: false,
      existingExtKeys: new Set(snap.worksByExtId.keys()),
    });
    assert.deepEqual(
      curated.selected.map((c) => c.providerExternalId),
      ["movie-438631", "movie-693134", "tv-100"]
    );
    assert.equal(curated.deferredSequels.length, 1);
    assert.equal(curated.deferredSequels[0].providerExternalId, "movie-999999");

    const dedup = deduplicateCandidates([existingMovieSameTmdbId, partTwo, tvSameNumericId], snap);
    assert.equal(dedup.existingDuplicates.length, 1);
    assert.equal(dedup.existingDuplicates[0].matchedWork?.slug, "dune-part-one");
    assert.equal(dedup.existingDuplicates[0].matchedWork?.matchedBy, "wikidata:Q60834962");
    assert.equal(dedup.newCandidates.length, 2);
    assert.equal(dedup.newCandidates[0].assignedEditionCode, "FLM · 018");
    assert.equal(dedup.newCandidates[1].assignedEditionCode, "TVS · 014");

    // Reused normalized org name "Production I.G" -> existing "production-ig"
    assert.equal(dedup.newOrganizations.length, 0);
    assert.equal(dedup.reusedEntities.organizations, 1);
    assert.equal(partTwo.organizations[0].slug, "production-ig");
    assert.equal(normalizeEntityNameKey("Production I.G"), "productionig");

    // Collection sequel resolved to existing dune-part-one via wikidata match
    assert.equal(dedup.proposedRelations.length, 1);
    assert.equal(dedup.proposedRelations[0].sourceSlug, "dune-part-two");
    assert.equal(dedup.proposedRelations[0].targetSlug, "dune-part-one");
    assert.equal(dedup.proposedRelations[0].relationType, "sequel_to");
  });

  it("extracts TMDB character names with qualifiers, slash roles, honorifics, and juror numbering", () => {
    assert.deepEqual(extractTmdbCharacterNames("Vi (voice)"), ["Vi"]);
    assert.deepEqual(extractTmdbCharacterNames("Ellis Boyd 'Red' Redding"), ["Ellis Boyd 'Red' Redding"]);
    assert.deepEqual(extractTmdbCharacterNames("Juror 8"), ["Juror 8"]);
    assert.deepEqual(extractTmdbCharacterNames("Narrator", { isLeadMovie: true }), ["Narrator"]);
    assert.deepEqual(extractTmdbCharacterNames("Narrator"), []);
    assert.deepEqual(extractTmdbCharacterNames("Salvatore 'Totò' Di Vita (teen)"), ["Salvatore 'Totò' Di Vita"]);
    assert.deepEqual(extractTmdbCharacterNames("Maria Di Vita (aged)"), ["Maria Di Vita"]);
    assert.deepEqual(extractTmdbCharacterNames("Don Vito Corleone"), ["Vito Corleone"]);
    assert.deepEqual(extractTmdbCharacterNames("Don Michael Corleone"), ["Michael Corleone"]);
    assert.deepEqual(extractTmdbCharacterNames("Don Draper"), ["Don Draper"]);
    assert.deepEqual(extractTmdbCharacterNames("Rick Sanchez / Morty Smith (voice)"), ["Rick Sanchez", "Morty Smith"]);
    assert.deepEqual(extractTmdbCharacterNames("King / Hooty (voice)"), ["Hooty"]);
    assert.deepEqual(extractTmdbCharacterNames("King / Hooty (voice)", { isCoreCast: true }), ["King", "Hooty"]);
    assert.deepEqual(extractTmdbCharacterNames("Mark Grayson / Invincible (voice)"), ["Mark Grayson"]);
    assert.deepEqual(
      extractTmdbCharacterNames("Elena Mendola (teen) / Elena's daughter (in Director's cut)"),
      ["Elena Mendola"]
    );
    assert.deepEqual(extractTmdbCharacterNames("Man Waiting for Elevator"), []);
    assert.deepEqual(extractTmdbCharacterNames("Stenographer"), []);
  });

  it("dedups age-prefixed and age-qualified movie characters and links Godfather names", () => {
    const base = {
      original_language: "en",
      release_date: "2026-04-22",
      runtime: 128,
      status: "Released",
      vote_average: 8.5,
      overview: "Biopic.",
      genres: [{ id: 18, name: "Drama" }],
      external_ids: {},
    };
    const michael = normalizeTmdbMovie({
      ...base,
      id: 936075,
      title: "Michael",
      credits: {
        cast: [
          { id: 1, name: "A", character: "Michael", order: 0 },
          { id: 2, name: "B", character: "Joseph Jackson", order: 1 },
          { id: 3, name: "C", character: "Young Michael", order: 3 },
        ],
      },
    });
    assert.deepEqual(michael.characters.map((c) => c.canonicalName), ["Michael", "Joseph Jackson"]);

    const paradiso = normalizeTmdbMovie({
      ...base,
      id: 11216,
      title: "Cinema Paradiso",
      credits: {
        cast: [
          { id: 1, name: "A", character: "Alfredo", order: 0 },
          { id: 2, name: "B", character: "Salvatore 'Totò' Di Vita (adult)", order: 1 },
          { id: 3, name: "C", character: "Salvatore 'Totò' Di Vita (teen)", order: 2 },
          { id: 4, name: "D", character: "Maria Di Vita (young)", order: 5 },
          { id: 5, name: "E", character: "Maria Di Vita (aged)", order: 6 },
        ],
      },
    });
    assert.deepEqual(
      paradiso.characters.map((c) => c.canonicalName),
      ["Alfredo", "Salvatore 'Totò' Di Vita", "Maria Di Vita"]
    );

    const angry = normalizeTmdbMovie({
      ...base,
      id: 389,
      title: "12 Angry Men",
      credits: {
        cast: [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: `A${n}`, character: `Juror ${n}`, order: n - 1 })),
      },
    });
    assert.deepEqual(angry.characters.map((c) => c.canonicalName), ["Juror 1", "Juror 2", "Juror 3", "Juror 4", "Juror 5"]);

    const fightClub = normalizeTmdbMovie({
      ...base,
      id: 550,
      title: "Fight Club",
      credits: {
        cast: [
          { id: 1, name: "A", character: "Narrator", order: 0 },
          { id: 2, name: "B", character: "Tyler Durden", order: 1 },
        ],
      },
    });
    assert.deepEqual(fightClub.characters.map((c) => c.canonicalName), ["Narrator", "Tyler Durden"]);

    const gf1 = normalizeTmdbMovie({
      ...base,
      id: 238,
      title: "The Godfather",
      credits: { cast: [{ id: 1, name: "A", character: "Don Vito Corleone", order: 0 }] },
    });
    const gf2 = normalizeTmdbMovie({
      ...base,
      id: 240,
      title: "The Godfather Part II",
      credits: { cast: [{ id: 2, name: "B", character: "Vito Corleone", order: 3 }] },
    });
    assert.equal(gf1.characters[0].slug, gf2.characters[0].slug);
    assert.equal(gf1.characters[0].slug, "vito-corleone");
  });

  it("ranks TV aggregate cast by episode share and counts only aired seasons", () => {
    const primal = normalizeTmdbTv({
      id: 89456,
      name: "Primal",
      original_language: "en",
      first_air_date: "2019-10-08",
      status: "Returning Series",
      in_production: true,
      number_of_seasons: 4,
      number_of_episodes: 30,
      vote_average: 8.6,
      overview: "A caveman forms a bond with a dinosaur.",
      genres: [{ id: 16, name: "Animation" }],
      seasons: [
        { season_number: 0, air_date: "2020-11-14", episode_count: 2 },
        { season_number: 1, air_date: "2019-10-08", episode_count: 10 },
        { season_number: 2, air_date: "2022-07-22", episode_count: 10 },
        { season_number: 3, air_date: "2026-01-11", episode_count: 10 },
        { season_number: 4, air_date: null, episode_count: 0 },
      ],
      aggregate_credits: {
        cast: [
          { id: 1, name: "A", roles: [{ character: "Spear (voice)" }], order: 84, total_episode_count: 30 },
          { id: 2, name: "B", roles: [{ character: "Mira (voice)" }], order: 511, total_episode_count: 14 },
          { id: 3, name: "C", roles: [{ character: "Shelton (voice)" }], order: 1, total_episode_count: 1 },
        ],
      },
      external_ids: {},
    });
    assert.deepEqual(primal.characters.map((c) => c.canonicalName), ["Spear", "Mira"]);
    assert.equal(primal.durationOrLength, "3 Seasons · 30 Episodes");

    const rick = normalizeTmdbTv({
      id: 60625,
      name: "Rick and Morty",
      original_language: "en",
      first_air_date: "2013-12-02",
      status: "Returning Series",
      vote_average: 8.7,
      overview: "Adventures across the universe.",
      genres: [{ id: 16, name: "Animation" }],
      aggregate_credits: {
        cast: [
          { id: 1, name: "A", roles: [{ character: "Jerry Smith (voice)" }], order: 1, total_episode_count: 91 },
          { id: 2, name: "B", roles: [{ character: "Summer Smith (voice)" }], order: 2, total_episode_count: 91 },
          { id: 3, name: "C", roles: [{ character: "Beth Smith (voice)" }], order: 3, total_episode_count: 91 },
          { id: 4, name: "D", roles: [{ character: "Rick Sanchez / Morty Smith (voice)" }], order: 0, total_episode_count: 61 },
        ],
      },
      external_ids: {},
    });
    assert.deepEqual(
      rick.characters.map((c) => c.canonicalName),
      ["Rick Sanchez", "Morty Smith", "Jerry Smith", "Summer Smith", "Beth Smith"]
    );

    assert.deepEqual(
      countAiredSeasonsAndEpisodes(
        [
          { season_number: 0, air_date: "2019-10-28", episode_count: 3 },
          { season_number: 1, air_date: "2024-01-17", episode_count: 8 },
          { season_number: 2, air_date: "2025-10-29", episode_count: 8 },
          { season_number: 3, air_date: null, episode_count: 0 },
        ],
        5,
        16,
        "2026-12-28"
      ),
      { seasons: 2, episodes: 16 }
    );
    assert.deepEqual(
      countAiredSeasonsAndEpisodes(
        [
          { season_number: 1, air_date: "2021-03-25", episode_count: 8 },
          { season_number: 2, air_date: "2023-11-02", episode_count: 8 },
          { season_number: 3, air_date: "2025-02-06", episode_count: 8 },
          { season_number: 4, air_date: "2026-03-18", episode_count: 8 },
          { season_number: 5, air_date: "2027-02-17", episode_count: 8 },
        ],
        5,
        40,
        "2026-12-28"
      ),
      { seasons: 4, episodes: 32 }
    );
  });

  it("cleans zero-width chars, slugifies Disney+, and applies the Heartstopper status override", () => {
    assert.equal(collapseWs("Mordor.\u200B"), "Mordor.");
    assert.equal(collapseWs("sitcom horse of the '90s , 20 years later"), "sitcom horse of the '90s, 20 years later");
    assert.equal(slugifyOrganizationName("Disney+"), "disney-plus");

    const hs = normalizeTmdbTv({
      id: 124834,
      name: "Heartstopper",
      original_language: "en",
      first_air_date: "2022-04-22",
      last_air_date: "2024-10-03",
      status: "Canceled",
      in_production: false,
      vote_average: 8.6,
      overview: "Teens Charlie and Nick discover their friendship might be something more.",
      genres: [{ id: 18, name: "Drama" }],
      networks: [{ id: 213, name: "Netflix" }],
      external_ids: {},
    });
    assert.equal(hs.status, "completed");
    assert.equal(hs.attributes.statusNote, "Concluded with the 2026 feature film Heartstopper Forever.");
    assert.equal(validateCandidate(hs).valid, true);
  });

  it("overlays staged Batch 3 SQL onto a snapshot and advances movie edition codes", () => {
    const snap = makeEmptySnapshot();
    snap.categorySlugToId.set("movies", 3);
    snap.categorySlugToId.set("tv-series", 4);
    snap.categoryShortCode.set("movies", "FLM");
    snap.categoryShortCode.set("tv-series", "TVS");
    snap.highestEditionByCategory.set("movies", 17);
    snap.highestEditionByCategory.set("tv-series", 13);

    const b3Path = path.join(
      process.cwd(),
      "scripts",
      "ingest",
      "output",
      "tmdb-movies-tv-series-batch3-combined-staged.sql"
    );
    applySqlFileToSnapshot(snap, b3Path);

    assert.equal(snap.highestEditionByCategory.get("movies"), 42);
    assert.equal(snap.highestEditionByCategory.get("tv-series"), 38);
    assert.ok(snap.worksBySlug.has("the-godfather"));
    assert.ok(snap.worksByExtId.has(makeWorkExtLookupKey("tmdb", "movie-238", "movies")));
    assert.ok(snap.creatorsByNameKey.has(normalizeEntityNameKey("Christopher Nolan")));
    assert.ok(snap.orgsByNameKey.has(normalizeEntityNameKey("Syncopy")));

    const batch3Dup = normalizeTmdbMovie({
      id: 238,
      title: "The Godfather",
      original_language: "en",
      release_date: "1972-03-14",
      runtime: 175,
      status: "Released",
      vote_average: 8.7,
      overview: "Spanning the years 1945 to 1955.",
      genres: [{ id: 18, name: "Drama" }],
      external_ids: { imdb_id: "tt0068646", wikidata_id: "Q47703" },
    });
    const newMovie = normalizeTmdbMovie({
      id: 27205,
      title: "Inception",
      original_language: "en",
      release_date: "2010-07-16",
      runtime: 148,
      status: "Released",
      vote_average: 8.4,
      overview: "A thief enters dreams to plant an idea.",
      genres: [{ id: 878, name: "Science Fiction" }],
      credits: {
        crew: [{ id: 525, name: "Christopher Nolan", job: "Director" }],
      },
      production_companies: [{ id: 9996, name: "Syncopy", origin_country: "GB" }],
      external_ids: { imdb_id: "tt1375666", wikidata_id: "Q25188" },
    });

    const dedup = deduplicateCandidates([batch3Dup, newMovie], snap);
    assert.equal(dedup.existingDuplicates.length, 1);
    assert.equal(dedup.existingDuplicates[0].matchedWork?.slug, "the-godfather");
    assert.equal(dedup.newCandidates.length, 1);
    assert.equal(dedup.newCandidates[0].assignedEditionCode, "FLM · 043");
    assert.equal(dedup.newCreators.length, 0);
    assert.equal(dedup.reusedEntities.creators, 1);
    assert.equal(dedup.newOrganizations.length, 0);
    assert.equal(dedup.reusedEntities.organizations, 1);
  });

  it("resolves TMDB collection predecessors by normalized title and category when live work lacks TMDB ID", () => {
    const snap = makeEmptySnapshot();
    snap.categorySlugToId.set("movies", 3);
    snap.categoryShortCode.set("movies", "FLM");
    snap.highestEditionByCategory.set("movies", 42);

    const existingAlien = {
      id: "uuid-alien",
      slug: "alien",
      categorySlug: "movies",
      title: "Alien",
      originalTitle: null,
      editionCode: "FLM · 017",
      releaseYear: 1979,
      normalizedTitles: [normalizeTitleKey("Alien")],
    };
    snap.worksById.set(existingAlien.id, existingAlien);
    snap.worksBySlug.set(existingAlien.slug, existingAlien);
    snap.worksByExtId.set("wikidata::Q103569", existingAlien);

    const aliens = normalizeTmdbMovie(
      {
        id: 679,
        title: "Aliens",
        original_language: "en",
        release_date: "1986-07-18",
        runtime: 137,
        status: "Released",
        vote_average: 8.0,
        overview: "Ripley returns to LV-426 with colonial marines.",
        genres: [{ id: 878, name: "Science Fiction" }],
        belongs_to_collection: { id: 8091, name: "Alien Collection" },
        external_ids: { imdb_id: "tt0090605", wikidata_id: "Q104814" },
      },
      {
        id: 8091,
        name: "Alien Collection",
        parts: [
          { id: 348, title: "Alien", release_date: "1979-05-25" },
          { id: 679, title: "Aliens", release_date: "1986-07-18" },
        ],
      }
    );

    const curated = selectCuratedTmdbCandidates({
      candidates: [aliens],
      limit: 1,
      includeSequels: false,
      existingExtKeys: new Set(snap.worksByExtId.keys()),
      existingTitleKeysByCategory: new Set(["movies::alien"]),
    });
    assert.equal(curated.deferredSequels.length, 0);
    assert.deepEqual(curated.selected.map((c) => c.providerExternalId), ["movie-679"]);

    const dedup = deduplicateCandidates([aliens], snap);
    assert.equal(dedup.proposedRelations.length, 1);
    assert.equal(dedup.proposedRelations[0].sourceSlug, "aliens");
    assert.equal(dedup.proposedRelations[0].targetSlug, "alien");
    assert.equal(dedup.proposedRelations[0].relationType, "sequel_to");
  });

  it("excludes anime, donghua, documentaries, reality, talk shows, and incomplete TMDB TV items", () => {
    assert.equal(
      shouldExcludeTmdbTvItem({ originalLanguage: "ja", genreIds: [16, 10759] }),
      true
    );
    assert.equal(
      shouldExcludeTmdbTvItem({ originalLanguage: "en", originCountries: ["JP"], genreIds: [16, 18] }),
      true
    );
    assert.equal(
      shouldExcludeTmdbTvItem({ originalLanguage: "zh", genreIds: [16, 10765] }),
      true
    );
    assert.equal(
      shouldExcludeTmdbTvItem({ originalLanguage: "en", genreIds: [99] }),
      true
    );
    assert.equal(
      shouldExcludeTmdbTvItem({ originalLanguage: "en", genreIds: [18], type: "Reality" }),
      true
    );
    assert.equal(
      shouldExcludeTmdbTvItem({ originalLanguage: "en", genreIds: [35], type: "Talk Show" }),
      true
    );
    assert.equal(
      shouldExcludeTmdbTvItem({
        originalLanguage: "en",
        genreIds: [18],
        type: "Scripted",
        overview: "",
        firstAirDate: "2020-01-01",
        requireDetailFields: true,
      }),
      true
    );
    // Western non-anime scripted animation & live-action drama pass
    assert.equal(
      shouldExcludeTmdbTvItem({
        originalLanguage: "en",
        originCountries: ["US"],
        genreIds: [16, 10765],
        type: "Scripted",
        overview: "A valid animated series.",
        firstAirDate: "2012-04-14",
        requireDetailFields: true,
      }),
      false
    );
    assert.equal(
      shouldExcludeTmdbTvItem({
        originalLanguage: "ko",
        originCountries: ["KR"],
        genreIds: [18],
        type: "Scripted",
        overview: "A valid Korean drama.",
        firstAirDate: "2019-12-14",
        requireDetailFields: true,
      }),
      false
    );
  });

  it("attaches curated official TV sequel/prequel relations and resolves against live catalog", () => {
    const snap = makeEmptySnapshot();
    const got: ExistingWorkRef = {
      id: "work-got",
      slug: "game-of-thrones",
      categorySlug: "tv-series",
      title: "Game of Thrones",
      originalTitle: null,
      editionCode: "TVS · 014",
      releaseYear: 2011,
      normalizedTitles: [normalizeTitleKey("Game of Thrones")],
    };
    snap.worksById.set(got.id, got);
    snap.worksBySlug.set(got.slug, got);
    snap.worksByExtId.set("tmdb::tv::1399", got);

    const hotd = normalizeTmdbTv({
      id: 94997,
      name: "House of the Dragon",
      original_language: "en",
      origin_country: ["US"],
      first_air_date: "2022-08-21",
      status: "Returning Series",
      in_production: true,
      vote_average: 8.4,
      overview: "The Targaryen civil war unfolds.",
      genres: [{ id: 18, name: "Drama" }],
      external_ids: { imdb_id: "tt11198330", wikidata_id: "Q72930286" },
    });

    assert.equal(hotd.relations.length, 1);
    assert.equal(hotd.relations[0].otherExternalId, "tv-1399");
    assert.equal(hotd.relations[0].relationType, "prequel_to");

    const dedup = deduplicateCandidates([hotd], snap);
    assert.equal(dedup.proposedRelations.length, 1);
    assert.equal(dedup.proposedRelations[0].sourceSlug, "house-of-the-dragon");
    assert.equal(dedup.proposedRelations[0].targetSlug, "game-of-thrones");
    assert.equal(dedup.proposedRelations[0].relationType, "prequel_to");
  });

  it("normalizes rebranded TV networks, applies country/creator overrides, and links DS9 to TNG", () => {
    assert.equal(normalizeTmdbNetworkName("BBC Three (Online)"), "BBC Three");
    assert.deepEqual(
      deduplicateTmdbNetworks([
        { id: 1, name: "Max" },
        { id: 2, name: "HBO Max" },
      ]).map((n) => n.name),
      ["HBO Max"]
    );
    assert.deepEqual(
      deduplicateTmdbNetworks([
        { id: 3, name: "Epix" },
        { id: 4, name: "MGM+" },
      ]).map((n) => n.name),
      ["MGM+"]
    );

    const bsg = normalizeTmdbTv({
      id: 1972,
      name: "Battlestar Galactica",
      original_language: "en",
      origin_country: ["CA"],
      first_air_date: "2004-12-08",
      status: "Ended",
      overview: "Humanity flees across space aboard the Battlestar Galactica.",
      genres: [{ id: 18, name: "Drama" }],
    });
    assert.equal(bsg.originCountry, "US");

    const carrie = normalizeTmdbTv({
      id: 288673,
      name: "Carrie",
      original_language: "en",
      origin_country: ["CA"],
      first_air_date: "2026-10-07",
      status: "Returning Series",
      in_production: true,
      overview: "A telekinetic teenager confronts bullying and her mother.",
      genres: [{ id: 18, name: "Drama" }],
    });
    assert.equal(carrie.originCountry, "US");

    const jlu = normalizeTmdbTv({
      id: 84200,
      name: "Justice League Unlimited",
      original_language: "en",
      origin_country: ["US"],
      first_air_date: "2004-07-31",
      status: "Ended",
      overview: "An expanded Justice League defends Earth.",
      genres: [{ id: 16, name: "Animation" }],
    });
    assert.equal(jlu.creators.length, 1);
    assert.equal(jlu.creators[0].name, "Bruce Timm");
    assert.equal(jlu.creators[0].externalId?.externalId, "person-34934");

    const ds9 = normalizeTmdbTv({
      id: 580,
      name: "Star Trek: Deep Space Nine",
      original_language: "en",
      origin_country: ["US"],
      first_air_date: "1993-01-03",
      status: "Ended",
      overview: "Commanders guard a strategic Cardassian space station.",
      genres: [{ id: 10765, name: "Sci-Fi & Fantasy" }],
    });
    assert.equal(ds9.relations.length, 1);
    assert.equal(ds9.relations[0].otherExternalId, "tv-655");
    assert.equal(ds9.relations[0].relationType, "same_universe");
    assert.equal(ds9.relations[0].isBidirectional, true);
    assert.equal(ds9.relations[0].direction, "source_is_this");
    assert.equal(ds9.relations[0].evidenceSource, "Wikipedia");
    assert.ok(!ds9.relations[0].evidenceUrl.includes("themoviedb.org"));

    for (const [tvId, specs] of Object.entries(CURATED_TV_VERIFIED_RELATIONS)) {
      for (const spec of specs) {
        assert.ok(
          spec.evidenceSource.trim().length > 0 &&
            spec.evidenceSource !== "TMDB / Official Series Record",
          `Invalid evidenceSource for tv-${tvId}`
        );
        assert.ok(
          spec.evidenceUrl.startsWith("https://") &&
            !/^https:\/\/www\.themoviedb\.org\/tv\/\d+$/.test(spec.evidenceUrl),
          `Bare TMDB URL disallowed for tv-${tvId}: ${spec.evidenceUrl}`
        );
      }
    }
  });
});
