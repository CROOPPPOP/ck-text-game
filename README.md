# CK Text Game

A browser based, text driven medieval dynasty and social mobility simulation built with Next.js, React, and TypeScript. The game runs entirely locally: a deterministic rules engine plus a fragment based narrative engine. It makes no external AI or network calls.

## Run locally

- Node.js 22 or newer
- npm

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>.

## Useful commands

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm test           # Node test runner through tsx
npm run build      # Production build
```

The older top level `test_*.ts` and `test_*.mjs` files are historical scenario scripts. The maintained automated suite lives under `tests/` and runs in CI.

## System map

- `src/lib/engine/simulationCore.ts`: deterministic action resolution and initial game state.
- `src/lib/engine/timeEngine.ts`: calendar date, day/month/year progression, and speed controls. Player actions do not advance calendar time.
- `src/lib/engine/events/`: historical, court, church, realm, and epidemic events.
- `src/lib/engine/militaryEngine.ts`, `src/lib/engine/mapData.ts`: army movement, battles, sieges, and map data.
- `src/lib/estate.ts`, `src/lib/estateEconomy.ts`, `src/lib/populationEconomy.ts`: estate, construction, population, and economy rules.
- `src/lib/characterRelations.ts`, `src/lib/factionRelations.ts`: character agendas and faction hostility.
- `src/lib/geneticEngine.ts`, `src/lib/engine/genesisEngine.ts`, `src/lib/statusPromotion.ts`: inheritance, character generation, and social advancement.
- `src/lib/random.ts`: the seeded game RNG. All game rules draw from it, and its state is stored with saves and undo snapshots.
- `src/lib/engine/monthlyTick.ts`: `processMonthlyTick`, the only place monthly income, aging, population, and monthly events are applied.
- `src/lib/saveManager.ts`: local save slots, autosaves, undo state, and settings.
- `src/lib/narrative/`: local, fragment based narrative engine (Korean particle handling, inline `{~a|b}` phrase variants, tag weighted fragment picker, repeat memory that is stored with saves). Content lives in `content/` and is used as the offline fallback for dialogue, diplomatic letters, and battle dispatches.
- `src/lib/engine/chronicler.ts`: thin wrappers the UI calls for dialogue, letters, and battle dispatches.

## Gameplay direction

The full system inventory, core loop proposal, CK3 reference principles, milestones, and acceptance criteria are in [docs/GAME_SYSTEMS_PLAN.md](docs/GAME_SYSTEMS_PLAN.md).
