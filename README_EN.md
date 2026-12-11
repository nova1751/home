<div align="center">

# Home

**A fast, statically prerendered personal start page built with Nuxt 4 and an on-demand gapless music player.**

[![Build](https://github.com/nova1751/home/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/nova1751/home/actions/workflows/build.yml)
![Nuxt 4](https://img.shields.io/badge/Nuxt-4-00dc82?logo=nuxt&logoColor=white)
[![MIT License](https://img.shields.io/badge/license-MIT-427d6a)](./LICENSE)

**[Live Site](https://refrain.site)** · [Features](#features) · [Quick Start](#quick-start) · [Configuration](#configuration) · [Deployment](#deployment) · [简体中文](./README.md)

</div>

## Features

- **Static prerendering & fast first paint**: Built with Nuxt 4 (`nuxt generate`). An inline `<head>` script renders a 32px WebP blur placeholder on the very first frame and preloads the wallpaper with high priority, while `sharp` generates 3:4 portrait crops at build time for narrow viewports.
- **Multiple wallpaper sources & showcase mode**: Switch between the local WebP gallery, Bing Daily, random 4K scenery, and random anime wallpapers. Middle-click any empty area (or open Settings) to enter full-screen wallpaper preview with quick refresh and download controls (`Esc` or click to exit).
- **On-demand gapless music player**: Powered by [`@nova1751/aplayer`](https://github.com/nova1751/aplayer). Hovering or focusing the music entry pre-warms the player chunk and playlist silently. Supports streaming gapless playback for albums and playlists, automatic primary/fallback API recovery, 15-minute playlist caching, Spacebar play/pause toggle, footer lyrics, and system Media Session controls.
- **Live weather, Hitokoto & time progress**: Fetches visitor weather through a same-origin `GET /api/weather/local` endpoint (zero client-side API keys), paired with Hitokoto quotes, an LED digital clock, and day/week/month/year progress bars.
- **Lightweight & accessible**: No Pinia or heavy UI/icon libraries—state is managed via Nuxt composables and inline SVG icons are split for lazy loading. Includes responsive mobile navigation, keyboard and focus management, optional custom cursor on fine-pointer devices, and desktop/mobile Playwright E2E coverage.

## Quick Start

Requires Node.js `>= 20.19` (22 LTS recommended) and `pnpm` (`pnpm@10.33.0` declared in `package.json`).

```bash
pnpm install
pnpm dev
```

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the development server (`nuxt dev --host`) |
| `pnpm build` | Prerender the static site into `.output/public` (also crops portrait wallpapers) |
| `pnpm preview` | Serve `.output/public` locally |
| `pnpm typecheck` | Run `nuxt typecheck` |
| `pnpm lint` | Run ESLint with auto-fix (`pnpm exec eslint .` for read-only CI checks) |
| `pnpm format` | Format `app/` with Prettier |
| `pnpm test:e2e` | Run Playwright E2E tests against `.output/public` (run `pnpm build` first) |

> [!TIP]
> To reuse your local Chrome installation for E2E tests without downloading Chromium, run `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e`.

## Configuration

### Environment Variables

Site metadata and music settings are injected at build time from `.env` (see [`nuxt.config.ts`](./nuxt.config.ts)):

| Variable | Description |
| --- | --- |
| `VITE_SITE_NAME` / `VITE_SITE_AUTHOR` (or legacy `VITE_SITE_ANTHOR`) | Site title and author name |
| `VITE_SITE_DES` / `VITE_SITE_KEYWORDS` | `<meta>` description and keywords |
| `VITE_SITE_URL` | Domain displayed in the hero logo and footer link |
| `VITE_SITE_LOGO` / `VITE_SITE_MAIN_LOGO` / `VITE_SITE_APPLE_LOGO` | Favicon, hero logo, and Apple touch icon paths |
| `VITE_DESC_HELLO` / `VITE_DESC_TEXT` | Primary greeting heading and description |
| `VITE_DESC_HELLO_OTHER` / `VITE_DESC_TEXT_OTHER` | Alternate copy shown when clicking the description card |
| `VITE_SITE_START` / `VITE_SITE_ICP` | Launch date (`YYYY-MM-DD` or `YYYY`) and optional ICP filing number |
| `VITE_SONG_API` / `VITE_SONG_FALLBACK_API` | Primary and fallback Meting-compatible JSON playlist endpoints (cross-origin audio requires CORS) |
| `VITE_SONG_SERVER` / `VITE_SONG_TYPE` / `VITE_SONG_ID` | Music platform (e.g. `netease`), source type (`playlist`, `album`, etc.), and ID; leave `VITE_SONG_ID` empty to disable the player |

> On timeout or 5xx responses, requests automatically fall back to `VITE_SONG_FALLBACK_API` (4xx refusals or rate limits do not trigger fallback). Primary playlist responses are cached in `localStorage` for 15 minutes. Gapless playback is enabled automatically when `VITE_SONG_TYPE` is `playlist` or `album`.

### Site Links & Social Links

- **Site links**: Edit [`app/assets/data/siteLinks.json`](./app/assets/data/siteLinks.json). Icons are defined in [`app/utils/icons.ts`](./app/utils/icons.ts) and registered in [`app/components/Links.vue`](./app/components/Links.vue) (`Blog`, `Cloud`, `CompactDisc`, `Compass`, `Book`, `Fire`, `LaptopCode`).
- **Social links**: Edit [`app/assets/data/socialLinks.json`](./app/assets/data/socialLinks.json), with icon assets stored in `public/images/icon/`.

### Local Wallpapers, Icons & Fonts

- **Default wallpapers**: Place WebP files at `public/images/background{1..N}.webp` and append matching 32px-wide base64 WebP blur thumbnails to [`app/assets/data/bgThumbs.json`](./app/assets/data/bgThumbs.json). Wallpaper count is derived from that array, and portrait variants are cropped automatically via `sharp` during builds.
- **Site icons**: Stored under `public/images/icon/`.
- **Fonts**: `public/font/Pacifico-Regular.woff2` (logo character subset) and `public/font/UnidreamLED-Clock.woff2` (monospace clock digits subset); see [`public/font/README.md`](./public/font/README.md) for replacement notes. `HarmonyOS Sans` is loaded asynchronously at low priority after `window.load` so it never blocks first paint.

### Weather

Both this homepage and the companion blog call the same-origin `GET /api/weather/local` endpoint backed by a shared Cloudflare Worker—the browser never calls upstream weather providers directly and needs no API keys:

- **Geolocation**: Uses Cloudflare visitor coordinates when available, falls back to IP lookup via IP.SB, and defaults to Hangzhou if all lookups fail.
- **Weather & caching**: Queries QWeather first and falls back to Open-Meteo. Both the browser and the Worker cache weather for 10 minutes (location names for 6 hours). If all upstream providers fail, the Worker may serve the last successful result for the same coordinates for up to 1 hour.
- Worker source code and deployment docs live in the blog repository under `infrastructure/weather/`.

## Deployment

### Static Hosting (Recommended)

`pnpm build` outputs the prerendered site to `.output/public`, ready for **Cloudflare Workers Static Assets**, **Cloudflare Pages**, **Vercel**, **Netlify**, or any static file host:

- **Build command**: `pnpm build`
- **Output directory**: `.output/public`
- [`wrangler.jsonc`](./wrangler.jsonc) and [`public/_headers`](./public/_headers) configure Cloudflare Workers Static Assets hosting and caching headers for HTML, immutable `/_nuxt/*` assets, fonts, and images.

### Docker

```bash
docker build -t home .
docker run -p 12445:12445 -d home
```

Or with Docker Compose:

```bash
docker compose up -d
```

The multi-stage `Dockerfile` serves `.output/public` with `nginx:alpine` on port `12445` with gzip enabled.

### GitHub Actions

[`.github/workflows/build.yml`](./.github/workflows/build.yml) runs ESLint, `nuxt typecheck`, `pnpm build`, and Playwright E2E tests on every push to `main` and pull request. On `main` pushes and manual dispatches, it deploys the verified `.output/public` artifact to Cloudflare Workers Static Assets using the `CLOUDFLARE_ACCOUNT_ID` Actions variable and `CLOUDFLARE_API_TOKEN` secret.

## Project Structure

```text
├── app/
│   ├── assets/
│   │   ├── data/           Site links, social links, wallpaper blur thumbnails
│   │   └── style/          Global styles and SCSS variables
│   ├── components/         Wallpaper, clock/weather, Hitokoto, links, music player, settings modal
│   ├── composables/        State store (useMainStore), site config, and toasts
│   ├── plugins/            Client interactions (deferred fonts, middle-click preview, custom cursor)
│   └── utils/              API helpers, weather client, lyric clock, inline SVG icons
├── public/                 Static assets (icons, local wallpapers, font subsets, _headers, manifest)
├── scripts/                Local static preview server (serve-static.mjs)
├── tests/e2e/              Playwright end-to-end tests
├── nuxt.config.ts          Nuxt 4 config, env injection, and portrait wallpaper build hook
└── Dockerfile              Multi-stage Docker image for static hosting
```

## License & Acknowledgements

- Licensed under the [MIT License](./LICENSE).
- Independently maintained rewrite originally forked from the archived [imsyy/home](https://github.com/imsyy/home) project. Thanks to [@imsyy](https://github.com/imsyy) and all upstream contributors.
- Built with [Nuxt](https://nuxt.com/), [Vue](https://vuejs.org/), [@nova1751/aplayer](https://github.com/nova1751/aplayer), [sharp](https://sharp.pixelplumbing.com/), [Hitokoto](https://hitokoto.cn/), Bing Daily ([bing.biturl.top](https://bing.biturl.top/)), [XXAPI](https://xxapi.cn/), and [ZHUQIY](https://rimg.zhuqiy.top/).
