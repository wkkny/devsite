<p align="center">
  <img src="src/assets/profile-picture.webp" alt="Kritiraj's profile picture" width="96" height="96">
</p>

<h1 align="center">Kritiraj's portfolio</h1>

The source code and content for Kritiraj's portfolio, live at [wkkny.tech](https://www.wkkny.tech). It is a responsive React single-page site with projects, a GitHub contribution calendar, a résumé viewer, call booking, a visitor count, and an optional live "now playing" status.

- [Features](#features)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Now playing setup](#now-playing-setup)
- [How now playing works](#how-now-playing-works)
- [Agent-readable content](#agent-readable-content)
- [Deployment](#deployment)
- [Customize the portfolio](#customize-the-portfolio)
- [Project structure](#project-structure)
- [External services and privacy](#external-services-and-privacy)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Projects and tech stack.** Project cards with grid and list views on desktop, and a scrolling tech stack marquee with links.
- **GitHub activity.** A contribution calendar for each year from 2026, loaded from a public API. It opens on the current year and has a year picker, tooltips, and keyboard navigation. The calendar lives in `src/features/github-calendar/` and can be copied into other projects (see its [README](src/features/github-calendar/README.md)).
- **Résumé viewer.** Renders `public/Kritiraj-CV.pdf` in a dialog with PDF.js, sharp at any screen width, with a download button.
- **Book a call.** A Cal.com scheduler opens in a modal. Its script loads only when a visitor hovers, focuses, or touches the button, so it costs nothing on first load. The button is a real link, so it still works without JavaScript.
- **Email picker.** Visitors choose Gmail, Outlook, or their default mail app, and the message opens with a prefilled recipient and subject.
- **Now playing.** An optional status showing the current or most recently played track, read from [ListenBrainz](https://listenbrainz.org). It shows a live indicator while playing and how long ago the last track played, and it keeps the last track visible when nothing is playing or a request fails. With Spotify credentials, it also shows album art.
- **Visitor count.** Backed by a Vercel function and Upstash Redis.
- **Agent-friendly.** The page is client-rendered, so the build also writes `llms.txt`, an `index.md` copy of the whole page, `robots.txt`, `sitemap.xml`, schema.org JSON-LD, and a `<noscript>` copy of the content. All of it is generated from `src/data.ts` (see [Agent-readable content](#agent-readable-content)).
- **Polish.** Light and dark themes (the choice is saved in the browser), a canvas-drawn dithered banner, reduced-motion support, and touch-friendly controls.

Built with React 19, TypeScript, Vite 8, Tailwind CSS 4, shadcn/ui on Base UI, Motion for React, PDF.js, and the Cal.com embed. The API runs on Vercel functions with Upstash Redis. Bun runs the scripts, Vitest and Playwright run the tests, and Oxlint lints.

## Getting started

Use Bun 1.4.2, as declared in `package.json`.

```sh
git clone https://github.com/wkkny/Devsite.git
cd Devsite
bun install
bun run dev
```

Open the local URL printed by Vite. The default dev server shows a sample track and needs no credentials. It also proxies `/api/visitors` to the production site (see `vite.config.ts`), so the visitor count is real but local visits never increment it.

### Commands

| Command | Description |
| --- | --- |
| `bun run dev` | Start the Vite dev server with sample now-playing data. |
| `bun run dev:spotify` | Start Vercel's local server so the app can call the real `/api/now-playing`. |
| `bun run build` | Type-check the app and build the production files into `dist/`. |
| `bun run preview` | Serve the production build locally. |
| `bun run lint` | Run Oxlint. |
| `bun run test` | Run unit tests and Playwright browser tests. |
| `bun run test:unit` | Run the Vitest unit tests. |
| `bun run test:e2e` | Run the Playwright tests in Chromium. |

If Playwright has no Chromium binary installed, run `bunx playwright install chromium` once.

## Configuration

Everything is optional. Without any of these, the site builds and runs, and the now-playing status and visitor count are unavailable. Copy `.env.example` to `.env` for local use, or set the variables in your Vercel project.

| Variable | Required for | Description |
| --- | --- | --- |
| `LISTENBRAINZ_USERNAME` | Live now-playing status | The ListenBrainz user whose listens are shown. Must have a public profile. Server-side only. |
| `SPOTIFY_CLIENT_ID` | Album art | Spotify app client ID, used to look up album covers. Set it together with the secret. Server-side only. |
| `SPOTIFY_CLIENT_SECRET` | Album art | Spotify app client secret. Server-side only. |
| `UPSTASH_REDIS_REST_URL` | Deployed now-playing status and visitor count | Explicit HTTPS REST URL for the shared Upstash Redis database. Set it together with `UPSTASH_REDIS_REST_TOKEN`. If you set only one of the two, Redis counts as unconfigured and the KV pair is not used. Leave both empty to use the Vercel Marketplace `KV_REST_API_URL` and `KV_REST_API_TOKEN` pair. Server-side only. |
| `UPSTASH_REDIS_REST_TOKEN` | Deployed now-playing status and visitor count | Explicit Upstash Redis REST token, under the same rules. Server-side only. |
| `VITE_SPOTIFY_USE_MOCK` | Local development | Leave as `true` to show the sample track. Set to `false` to request the local API. |

Vite exposes variables with the `VITE_` prefix to the browser. Keep every other variable server-side, and never rename them with a `VITE_` prefix.

## Now playing setup

The page reads your listening from ListenBrainz, so you don't need a Spotify OAuth token.

1. Create a [ListenBrainz](https://listenbrainz.org) account and set up a scrobbler that submits your plays. For Spotify, connect your account on ListenBrainz's **Connect services** settings page so it imports your listening history.
2. Leave your profile public. The API can't read a private profile.
3. Set `LISTENBRAINZ_USERNAME` and `VITE_SPOTIFY_USE_MOCK=false` in `.env`.
4. Run `bun run dev:spotify` to use the `/api/now-playing` endpoint locally.
5. Optional: for album art, create an app in the [Spotify developer dashboard](https://developer.spotify.com/dashboard) and set both `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`. Without them, the status shows no artwork.

Imported Spotify plays can take several minutes to appear. See [How now playing works](#how-now-playing-works) for polling, caching, and limits.

## How now playing works

1. The page requests `/api/now-playing` about every two minutes while the tab is visible, with a little random jitter so visitors don't all arrive together.
2. `api/now-playing.ts` asks ListenBrainz for the user's "playing now" listen. If there is none, it asks for the five most recent listens and uses the newest valid one.
3. If Spotify credentials are set, `api/_spotify-album-art.ts` looks up album art for the track. Any failure there leaves the track as it was, so a Spotify outage never hides what's playing.
4. The response is `playing`, `recent`, or `idle`, with only the title, artist, album, cover image, play time, and a Spotify search link. ListenBrainz doesn't return Spotify track IDs, so the link opens a Spotify search for the song.

### Shared state and backoff

Vercel can run several function instances at once, so the endpoint keeps its state in Redis instead of in memory:

- The latest track, so instances reuse the same result for up to two minutes.
- The upstream rate-limit cooldown, so every instance honors the same `Retry-After` period.
- A 60-second backoff after an upstream failure.

During errors and rate limits, the endpoint keeps returning the last known track, and the page keeps showing it. Vercel's CDN caches fresh responses for 30 seconds. Stale, rate-limited, and error responses are never cached. The endpoint rejects any query string, because each new one would miss the CDN cache and could send extra requests upstream.

### Limits

- A track shows as "playing" only if your scrobbler reports it.
- Spotify's API reports completed listens late, so imported plays can take several minutes to appear. The status may show your previous track in the meantime.
- Redis is required on Vercel production and preview deployments. Without it, the endpoint returns an error and the status stays unavailable. Local runs such as `bun run dev:spotify` fall back to in-memory state.

## Agent-readable content

The page is a React app, so a reader that doesn't run JavaScript would otherwise see an empty `<div id="root">`. `vite/agent-files.ts` fixes that at build time, and `vite/agent-content.ts` builds everything from `src/data.ts`, so edit your details there and nothing drifts.

| Output | Purpose |
| --- | --- |
| `/llms.txt` | Index for LLMs in the [llmstxt.org](https://llmstxt.org) format. |
| `/index.md` | The whole page as Markdown. `vercel.json` also serves it at `/` when the request sends `Accept: text/markdown`. |
| `/robots.txt`, `/sitemap.xml` | Crawling rules, with AI crawlers (GPTBot, ClaudeBot, PerplexityBot and others) allowed by name, and the list of agent-readable files with `lastmod` dates. `/api/` is disallowed. |
| JSON-LD in `index.html` | One schema.org graph: `WebSite`, `ProfilePage`, `Person` and a `SoftwareSourceCode` node per project. |
| `<noscript>` in `index.html` | Plain HTML copy of the content for fetch-only agents. |
| `Link` headers, `rel="alternate"` | Point agents at `/llms.txt` and `/index.md` from `/`. |

`bun run dev` serves the same files, and `tests/agent-content.test.ts` covers them. The site URL comes from `siteUrl` in `src/data.ts`.

## Deployment

The app is set up for Vercel. Import the repository, use `bun run build` as the build command, and use `dist` as the output directory. Vercel deploys the files in `api/` as functions alongside the site: `now-playing.ts` and `visitors.ts`. Both need Redis.

Before enabling the now-playing status or the visitor count, connect [Upstash Redis through the Vercel Marketplace](https://vercel.com/docs/marketplace-storage). The integration provides `KV_REST_API_URL` and `KV_REST_API_TOKEN` as a pair. If you use the explicit `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` names instead, configure both. A partial explicit pair is not used. For the now-playing status, also add `LISTENBRAINZ_USERNAME`, and optionally the Spotify credentials, to the same Vercel environments. The rest of the portfolio works without any of these.

On a static host without Vercel functions, the frontend still builds and deploys. The now-playing status and visitor count then need server endpoints that implement `/api/now-playing` and `/api/visitors`.

## Customize the portfolio

| File | What to edit |
| --- | --- |
| `src/data.ts` | Owner name, role, bio, location, email, social links, GitHub username, Cal.com link, résumé path, visitor counter URL, projects, and tech stack. |
| `public/Kritiraj-CV.pdf` | The résumé shown in the viewer. If you rename it, update `resumeUrl` and `resumeFileName` in `src/data.ts`. |
| `src/assets/profile-picture.webp` | Profile image. |
| `public/favicon.png`, `public/og.png` | Favicon and link preview image. |
| `index.html` | Browser title, page description, favicon, and initial theme script. |
| `src/App.tsx` | Page layout and section order. |
| `src/sections/` | Profile, social links, project cards, tech stack, and footer markup. |
| `src/features/` | Self-contained features: theme, banner, now playing, visitor count, contact (email and booking), and résumé. |
| `src/index.css` | Theme colors, global styles, font setup, and animation styles. |

## Project structure

```text
api/                       Vercel functions for now-playing and the visitor count
e2e/                       Playwright browser tests
public/                    Static files: résumé PDF, favicon, link preview image
shared/                    Types and data parsing shared by the app and API
src/App.tsx                Page layout and section composition
src/data.ts                Owner, social, project, and tech stack data
src/sections/              Page sections: profile, projects, tech stack, footer
src/features/              One folder per feature, with its components, logic, and helpers
src/features/github-calendar/  Self-contained calendar component with its own README
src/motion/                Reveal components and helpers
src/components/ui/         shadcn/ui primitives
src/components/tooltip.tsx The site-styled tooltip built on the shadcn one
src/lib/                   Generic utilities shared across the app
tests/                     Vitest unit tests
```

## External services and privacy

- **GitHub calendar.** Requests public contribution data for the configured username from [github-contributions-api.jogruber.de](https://github-contributions-api.jogruber.de/). Change the username in `src/data.ts` when you fork the site.
- **Now playing.** `api/now-playing.ts` reads your latest listens from the ListenBrainz API and, if configured, looks up album art through the Spotify Web API. It returns only the title, artist, album, cover image, play time, link, and playback status to the browser.
- **Visitor count.** `api/visitors.ts` keeps one counter in the same Redis database. Each browser is counted once (tracked in `localStorage`). The server also counts each IP address at most once a day, storing only a SHA-256 hash of the address, which expires after 24 hours. Only the production deployment increments the count, so local development and previews never do.
- **Cal.com.** The booking modal loads Cal.com's embed script, and only after a visitor shows interest in the button.

These widgets depend on their services being reachable. The page remains usable if any of them is unavailable.

## Contributing

Changes to the portfolio code are welcome. Before opening a pull request, install dependencies and run the checks that apply to your change:

```sh
bun install
bun run lint
bun run test:unit
bun run test:e2e
bun run build
```

The browser tests build the app and serve it with Vite preview, including checks for production assets and optional chunk failures. They use mocked responses for now-playing, GitHub contributions, and the visitor counter, so they need no credentials. `tests/now-playing-distributed-state.test.ts` exercises independent production Redis adapters through a simulated Redis REST transport.

## License

The portfolio source code is licensed under the MIT License. It allows reuse, modification, and redistribution when the copyright and license notices are kept. [Read the license](LICENSE).

The MIT License does not cover Kritiraj's profile photo, name, likeness, biography, résumé, or personal branding. Replace those materials before reusing the site as a template. Third-party dependencies and assets remain under their own licenses.
