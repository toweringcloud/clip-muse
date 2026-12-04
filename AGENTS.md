# AGENTS.md — ClipMuse (`clip-muse`)

This is a [Flue](https://flueframework.com) + Cloudflare Workers AI + React 19 project built for the AX School *Put AI to Work* 2-week challenge.

## Project Layout

- `src/agents/hello.ts` — Starter `Hello` Flue agent (`FlueHelloAgent` Durable Object) verifying keyless Cloudflare Workers AI connectivity.
- `src/agents/clip-muse.ts` — Main `ClipMuse` director agent (`FlueClipMuseAgent` Durable Object) with `useSkill`, `usePersistentState`, and custom tools.
- `src/skills/stock-director/SKILL.md` — Agent skill defining child-friendly cinematography coaching and KR/EN stock metadata SEO rules.
- `src/tools/stock-niche.ts` — Niche pattern recommender & copyright/property-release safety checker.
- `src/tools/elevenlabs-sfx.ts` — ElevenLabs Sound Generation (`/v1/sound-generation`) tool with preset fallback when `ELEVENLABS_API_KEY` is omitted.
- `src/app.ts` — Hono HTTP route map mounting `/agents/hello`, `/agents/clip-muse`, and `/api/health`.
- `src/client/` — React 19 + `@flue/react` (`useFlueAgent`) + Tailwind v4 studio web UI.
- `wrangler.jsonc` — Cloudflare Workers configuration (Workers AI binding, SPA assets with `run_worker_first`, Durable Object SQLite migrations).

## Development Commands (Run inside WSL)

- `npm run dev` — Start Vite + Cloudflare Workers local dev server.
- `npm run check:types` — Run TypeScript (`tsc --noEmit`).
- `npm run build` — Build both the Cloudflare Worker (`dist/clip_muse`) and React SPA (`dist/client`).
- `npm run deploy` — Build and deploy to Cloudflare Workers.
