# Purba Bharatiya Lagna Chart (ପୂର୍ବ ଭାରତୀୟ ଲଗ୍ନ ଚକ୍ର)

A bilingual (**Odia / English**) Eastern Indian fixed-sign Lagna Chart, Janma Patrika, Jataka, Kundali Matching, and Vimshottari Dasha web application powered **100% client-side by Swiss Ephemeris v2.10.03 (WebAssembly)** for static hosting on **Cloudflare Pages**.

## Features

- **Swiss Ephemeris v2.10.03 (100% Static In-Browser)**
  - Runs `swisseph-wasm` directly inside the browser with bundled ephemeris data (`~1800–2400 AD`), requiring **zero backend server**, external API calls, or native C++ builds.
  - Uses exact `SEFLG_SWIEPH | SEFLG_SPEED`, `SE_MEAN_NODE`, `SE_TRUE_NODE`, `houses()`, and true-equinox-aligned `get_ayanamsa_ex_ut()` for Lahiri, Raman, KP, Tropical, and Biraja custom calibration.
- **Purba Bharatiya SVG Chart & Localization**
  - Fixed-sign 3×3 grid with diagonally split corners, **Mesha (ମେଷ)** at top-center, counter-clockwise mapping, per-chamber `<clipPath>` safety, Lagna marker, toggleable house numbers from Lagna, and **`x/y`** (Moon's 1-indexed Nakshatra / Moon's 1-indexed Rashi) in the center square.
  - Instant toggles for **ଓଡ଼ିଆ / English**, **Arabic (`123`) / Odia (`୧୨୩`) numerals**, and **Both / Mean / True** Rahu & Ketu nodes.
  - Quick location presets covering major Odisha cities plus Kolkata and New Delhi, SVG and JSON export, printable A4 Janma Patrika & Jataka sheets (PDF/JPG), and offline PWA support.

## Local Development

```bash
npm install
npm run dev      # Starts local Vite dev server on http://localhost:3000
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Builds static production bundle into dist/
npm run preview  # Previews dist/ locally
```

## Deploying to Cloudflare Pages (Static Build)

1. Connect your repository to **Cloudflare Pages** (or deploy `dist/` directly via Wrangler: `npx wrangler pages deploy dist`).
2. Configure the build settings:
   - **Framework preset:** `Vite` (or `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Node.js version (`NODE_VERSION`):** `22`
3. `public/_headers` sets `must-revalidate` on `/sw.js` and `/manifest.webmanifest`, immutable caching on `/assets/*`, and `application/wasm` headers for Swiss Ephemeris WebAssembly assets.

## Notes & Licensing

- **Rahu / Ketu:** Uses Swiss Ephemeris `SE_MEAN_NODE` and `SE_TRUE_NODE` directly.
- **Biraja Panjika Calibration:** Traditional Odia almanacs follow regional *Siddhanta* rules and sunrise conventions not standardized as one open formula. The **Biraja / Odia Panjika (Calibrated)** preset applies a transparent user-adjusted arcminute offset on top of Chitrapaksha Lahiri.
- **Licensing:** `swisseph-wasm` / Swiss Ephemeris is dual-licensed (**AGPL-3.0** for open-source/personal projects; a **Professional License** from Astrodienst AG is required for closed-source commercial redistribution).
