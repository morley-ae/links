# morleyae.com — Agent & Project Guide

Static personal website & scenepack library for **@morley.ae**, hosted on **GitHub Pages** (`morley-ae/links` → `main` branch → `CNAME: morleyae.com`).

---

## Repository Structure

```text
morleyae.com/
├── index.html                    # Main link-in-bio hub (3D iPhone mockup, particle canvas, CounterAPI)
├── CNAME                         # Custom domain: morleyae.com
├── assets/                       # Optimized & original icons/avatars (pfp_opt.jpg, logo_opt.jpg, ...)
├── endlessaudios/                # EndlessAudios link wrapper (embeds ../index.html with logo/title override)
├── scenepacks/                   # Searchable scenepack library (/scenepacks/)
│   ├── index.html                # Main catalog + dedicated pack detail view template
│   ├── style.css                 # SceneKeeper-inspired matte dark UI (#0f1115 + #4b9fe1)
│   ├── app.js                    # Search, filters, inline ghost suggestions, clean-URL router, download counter
│   ├── build-pages.py            # Generates scenepacks/<slug>/index.html with custom Open Graph tags
│   ├── data/
│   │   ├── packs.json            # All free scenepacks (21 packs)
│   │   └── featured.json         # Featured paid Payhip pack (Katniss Everdeen - 4K Clips, 6,99 €)
│   ├── covers/                   # Optimized 600×600 JPEG covers (~80–120 KB each)
│   └── <slug>/index.html         # Auto-generated clean-URL static pages (22 pages)
├── _scenekeeper/                 # Staged SceneKeeper site (underscore-prefixed = NOT live/linked yet)
└── _workers/
    └── scenepacks-counter/       # Cloudflare Worker + KV download counter
```

---

## Key Conventions & Design Decisions

### 1. Main Page (`index.html`)
- Keep the exact visual look of the 3D floating iPhone mockup (`Payhip`, `EndlessAudios™`, `TikTok`, `Instagram` in `14px` bold white, `9:41` status bar, `⋮` trailing icons, no extra bio subtitle).
- Keep all existing `data-counter` names (`payhip`, `scenepacks`, `dc-server`, `morleyae-tt`, `endlessaudios-tt`, `instagram-morleyae`) for `counterapi.dev` continuity.
- `Download my scenepacks` links to `/scenepacks/` (`target="_top"` so it also works from inside `endlessaudios/`).

### 2. Scenepacks (`/scenepacks/`)
- **Design system**: Matches SceneKeeper (`#0f1115` matte dark, `#15181e` elevated panels, `#4b9fe1` sky-blue accent, `Inter` font).
- **Zero layout shift**: `html { overflow-y: scroll; scrollbar-gutter: stable; }`.
- **Filters**: Single-select show/movie chips (`All`, `The Hunger Games`, `The 100`, `The Rookie`, `Sunrise on the Reaping`); no `New` or resolution filter chips, and resolution is excluded from search.
- **Category grouping**: Grouped under category headings when the search bar is empty; flat grid while searching.
- **Dedicated pack pages**: Clicking any card opens `/scenepacks/<slug>/` as a full page (not a modal) with specs, `Copy Link`, `Next Pack →`, and `More in <Category>`.
- **Clean URLs + Discord/WhatsApp embeds**:
  - Whenever `packs.json`, `featured.json`, or `scenepacks/index.html` changes, run:
    ```bash
    python3 scenepacks/build-pages.py
    ```
  - This regenerates every `scenepacks/<slug>/index.html` with individual `og:title`, `og:description`, and `og:image` metadata.
- **Covers**: Resize new `1080×1080` covers to `600×600` JPEG (quality 80) into `scenepacks/covers/`:
  ```bash
  sips -z 600 600 -s format jpeg -s formatOptions 80 "<src.jpg>" --out "scenepacks/covers/<slug>.jpg"
  ```

### 3. Download Counter (Cloudflare Worker + KV)
- **Live endpoint**: `https://scenepacks-counter.knobiwan13.workers.dev/downloads`
- **Source**: `_workers/scenepacks-counter/src/index.js` & `wrangler.jsonc`
- **KV namespace**: `SCENEPACKS_COUNTS` (`id: de412deae6744f349698a6e356ce3548`)
- **API**:
  - `GET /downloads` → `{ counts: { "<slug>": N }, total: N }`
  - `POST /downloads` with `{ "slug": "<slug>" }` → increments and returns `{ slug, downloads, total }`
- **Deploy Worker**:
  ```bash
  cd _workers/scenepacks-counter && npx wrangler deploy
  ```

### 4. SceneKeeper Staging (`_scenekeeper/`)
- Copied from `/Users/knobiwan/Developer/KeeperSuite/packages/scenekeeper/docs/`.
- **Do NOT link or rename `_scenekeeper/` to `scenekeeper/`** until the user explicitly asks to launch `morleyae.com/scenekeeper/`.
- Header brand uses `morley.ae` (`../assets/pfp_opt.jpg`) and shares the frosted-glass toast design with `/scenepacks/`.

### 5. Google Drive & Download Docs (Sunrise on the Reaping 4K)
- **Main SOTR folder**: `1CwTtntvw3RVyV0uwsFLotsiAw2iKJAYK` (`https://drive.google.com/drive/folders/1CwTtntvw3RVyV0uwsFLotsiAw2iKJAYK`)
- **Download Docs subfolder** (all 10 character Google Docs for Linkvertise targets): `1me6GESG4o4CTk-YvT3layYP7gJPs67u2` (`https://drive.google.com/drive/folders/1me6GESG4o4CTk-YvT3layYP7gJPs67u2`)
- **Drive quota bypass tutorial video**: `https://youtu.be/g5skyY6OL9w`
- **Local source folders**:
  - SOTR exports & covers: `/Users/knobiwan/EDITING/EXPORTS/sotr scps me/`
  - Older Payhip/Discord covers: `/Users/knobiwan/EDITING/10 OTHER/05 PAYHIP/payhip pack 3/scenepacks/scp covers/discord/`

---

## Local Preview & Deployment

- **Local preview server**:
  ```bash
  python3 -m http.server 4173 --bind 127.0.0.1 --directory /Users/knobiwan/Developer/morleyae.com
  ```
- **Deploy to GitHub Pages**:
  - Ensure local-only files (`_mobile-preview.html`, `.DS_Store`) remain ignored via `.gitignore`.
  - Commit and push to `origin main` (`https://github.com/morley-ae/links.git`).
