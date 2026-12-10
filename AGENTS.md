# Kritiraj's portfolio

A React 19 + Vite single-page portfolio with Vercel functions in `api/`. `README.md` has the full feature list, setup, deployment, and project structure. Read it instead of re-deriving them.

## Commands

Bun is the package manager (`packageManager` in `package.json`). Don't use `npm` or `yarn`.

- `bun run dev` starts the dev server with a sample now-playing track.
- `bun run lint` runs Oxlint.
- `bun run test:unit` runs Vitest. `bun run test:e2e` runs Playwright and builds the app first.
- `bun run build` type-checks and builds. Run it before finishing a change.

## Conventions

- `@/` maps to `src/` (see `vite.config.ts`).
- Owner details, projects, tech stack, and links live in `src/data.ts`. Edit them there, not in components.
- Never give a server-side environment variable a `VITE_` prefix. Vite sends those to the browser. This covers `LISTENBRAINZ_USERNAME`, the Spotify credentials, and the Redis credentials.
- Files in `api/` that start with `_` are shared helpers, not routes. `shared/` holds code used by both the app and the API.
- `src/features/github-calendar/` is self-contained and copyable. Don't import the rest of the site into it.
- Code in `src/features/<name>/` stays in that folder. `sections/` imports from `features/`, never the reverse. A feature imports only from `components/ui`, `lib/`, and `motion/`. The one exception is reading the theme with `useTheme`.
- Tests that touch now-playing, GitHub, or the visitor count use mocked responses. Don't make them depend on real credentials or network access.

## Docs

- The README's "How now playing works" section explains how the now-playing endpoint works at runtime, including caching, backoff, and Redis.
