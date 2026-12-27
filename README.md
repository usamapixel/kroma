# KROMA — Cross-Media Cultural Atlas & Editorial Archive

KROMA is an editorial cross-media discovery platform indexing **anime, manga, movies, TV series, video games, books, and music** inside a single connected archive. Each work is presented as an editorial dossier with verified canonical lineage, derived shared-entity relationships, strictly separated AI-discovered thematic parallels, and external registry links.

## Features

- **7 active media categories** (with presentation registry prepared for 15 planned categories): Anime, Manga, Movies, TV Series, Video Games, Books, and Music.
- **Connected knowledge graph** (in Supabase mode):
  - **57 published works** with full dossier pages (`/media/[slug]`).
  - **26 verified connections** (adaptations, sequels, prequels, spin-offs, soundtracks, companion works, shared universes) with directional labels and evidence citations.
  - **Derived shared-entity lineage** surfaced from franchises, fictional universes, characters, creators, and studios/publishers.
  - **16 published AI-discovered parallels** visually separated and explicitly labeled non-canonical.
  - **70 external registry identifiers** (Wikidata, AniList, MusicBrainz).
- **Digital Archive (`/explore`)** with instant search (matching titles, creators, co-credits, edition codes, genres, and tags), category tabs, genre filters, 4 sort modes, shareable URL state, and 3 display modes (**Editorial**, **Contact**, **Index**).
- **Saved Dossier**: client-side bookmarking persisted in browser `localStorage` (`kroma:saved-media`) with live counts synced across the Navbar and Explore view.
- **Responsive editorial UI** tested on desktop (`1440×900`) and mobile (`390×844`) with custom loading, empty, error, and 404 states.

## Tech Stack

- **Framework:** Next.js `16.5.3` (App Router, Turbopack, Cache Components, Partial Prefetching)
- **UI:** React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`, Lucide icons
- **Fonts:** Instrument Serif, Syne, Plus Jakarta Sans, JetBrains Mono (via `next/font/google`)
- **Database:** Supabase PostgreSQL (public read-only client via `@supabase/supabase-js` + `server-only`)

## Getting Started

### Prerequisites

- Node.js `20+` and `npm`

### 1. Install dependencies

```bash
npm install
```

### 2A. Run in Local Mode (no database required)

Local mode uses the bundled **28 curated sample works** (no entity graph or connections):

```bash
cp .env.example .env.local
# Keep KROMA_DATA_SOURCE=local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 2B. Run in Supabase Mode (full 57-work connected catalogue)

1. Copy `.env.example` to `.env.local` and configure:

```env
KROMA_DATA_SOURCE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_public_key_here
```

> **Security:** Use **only** the public publishable key (`sb_publishable_...`). Never place a `service_role` or `sb_secret_` key in Next.js environment variables.

2. Execute the schema and seed SQL files manually in the Supabase SQL Editor **in exact order**:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/seeds/0001_curated_28_works_seed.sql`
   3. `supabase/seeds/0002_curated_verified_connections_seed.sql`
   4. `supabase/seeds/0003_curated_ai_parallels_seed.sql`
   5. `supabase/seeds/0004_entity_graph_backfill_seed.sql`
   6. `supabase/seeds/0005_catalogue_expansion_batch2_seed.sql`

3. Build and start the production server:

```bash
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000).

> **Note:** For demos and production parity, prefer `npm run build && npm run start` over `npm run dev` (Next.js 16 dev mode can display an overlay warning on `/media/[slug]` due to `htmlLimitedBots` + `cacheComponents`; production builds have zero errors).

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the development server on `http://localhost:3000` |
| `npm run build` | Type-check, compile, and statically generate/prerender routes |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run strict TypeScript type checking |

## Production Deployment

1. Deploy to Vercel or any Node.js host supporting Next.js 16.
2. Configure environment variables in your host dashboard:
   - `KROMA_DATA_SOURCE=supabase` (or `local`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Ensure outbound HTTPS access to your Supabase project is available at **build time** in Supabase mode, because `generateStaticParams()` calls `getPublishedSlugs()` to prerender all `/media/[slug]` routes.

## Security & Data Model Overview

- **Public read-only access:** The web app uses a stateless `anon` Supabase client (`server-only`) with session persistence disabled and explicitly rejects `sb_secret_` / `service_role` keys during initialization.
- **Row Level Security (RLS):** Enabled on all 32 PostgreSQL tables; internal ingestion and AI pipeline tables have zero public grants or policies.
- **Column-level restrictions:** Restricted columns (`external_identifiers.raw_checksum`, `ai_connections.pipeline_run_id`) are never granted to or queried by public roles. All queries use explicit column lists (no `SELECT *`).
- **Saved Dossier:** Bookmarks are stored strictly in the visitor's browser `localStorage` under `kroma:saved-media` (no user accounts or database writes).

## Known Limitations

- **Curated artwork:** 28 works display CC0/public-domain imagery from `public/artwork/`; the remaining 29 expanded-catalogue works intentionally render KROMA's archival print-plate fallback until licensed artwork is curated.
- **Isolated entry:** `selected-ambient-works-85-92` is the sole work (`1/57`) without a verified, shared-entity, or AI connection yet.
- **Client-side Explore filtering:** `/explore` loads all published works in one request. Before scaling past a few hundred works (and well below PostgREST's 1,000-row default cap), migrate `/explore` to server-side pagination and filtering.
