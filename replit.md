# Neon Beats — Rhythm Dodge Game

## Overview
A copyright-free rhythm dodge game with neon cyberpunk aesthetics. Features bullet-hell canvas gameplay, 4 playable shapes (each with a unique ability + always-available dash), local co-op, Neon Token economy, character locking/unlocking, 3 game modes, DLC expansion chapters, community level editor, and a private Creator Studio.

## Architecture

### Stack
- **Frontend**: React + TypeScript + Vite (client/src/)
- **Backend**: Express + TypeScript (server/)
- **Database**: PostgreSQL via Drizzle ORM
- **Styling**: Tailwind CSS + shadcn/ui + custom neon cyberpunk theme (Orbitron/Rajdhani fonts)

### Key Pages
- `client/src/pages/Home.tsx` — Main menu (4 game modes, Settings link, token balance)
- `client/src/pages/Settings.tsx` — Music toggle, volume slider, controls reference, token balance, creator badge
- `client/src/pages/LevelSelect.tsx` — Scrollable track selection (base + DLC)
- `client/src/pages/Game.tsx` — Boss intro → character select (with token lock) → ready screen → playing → gameover/victory
- `client/src/pages/Results.tsx` — S/A/B/C/D rank display, token reward animation, leaderboard
- `client/src/pages/Community.tsx` — Browse community levels
- `client/src/pages/LevelEditor.tsx` — Build Mode level editor (unlocked after Story complete)
- `client/src/pages/CreatorStudio.tsx` — Creator-only studio (secret 7-click unlock)

### Core Components
- `client/src/components/GameCanvas.tsx` — HTML5 Canvas bullet-hell engine with:
  - 4 obstacle types: vertical beams, expanding pulse rings, diagonal lasers
  - Dash (SHIFT / DASH button): always available, 4× speed burst + 18-frame invincibility — no cooldown
  - Shape abilities (SPACE / ⚡ button): each has its own cooldown
  - Touch/joystick controls for iPad (left half = joystick, bottom-left = DASH, bottom-right = ABILITY)
  - Local co-op P2 (Arrow keys + Enter=dash + Period=ability)
  - DLC shape visuals: hexagon, star, cross, diamond, octagon, crescent
  - Difficulty scaling (spawn rate, speed multiplier)

## Player Shapes & Unique Abilities

| Shape    | Color   | Ability          | Effect                                    | Cooldown |
|----------|---------|------------------|-------------------------------------------|----------|
| Square   | Cyan    | INVINCIBLE       | 5 s golden invincibility aura             | 10 s     |
| Triangle | Red     | TRI-SHOT         | 3-bullet spread that destroys obstacles   | 2 s      |
| Pentagon | Purple  | SHOCKWAVE        | Expanding ring that pushes obstacles away | 4 s      |
| Circle   | Green   | NOVA BURST       | Spin shield + 8-directional bullet nova   | 3.5 s    |

All shapes also have: **Dash** (SHIFT) — always available, no cooldown, 4× speed burst + brief invincibility.

## Character & Token System

Stored in localStorage. Token key: `neonbeats_tokens`. Unlocked chars key: `neonbeats_unlocked`.

| Character | Shape    | Cost (◈ Neon Tokens) |
|-----------|----------|----------------------|
| Cyan      | square   | Free                 |
| Blaze     | triangle | 200                  |
| Orbit     | circle   | 200                  |
| Volt      | pentagon | 350                  |
| Hex       | hexagon  | 500 (DLC)            |
| Vex       | star     | 500 (DLC)            |
| Nova      | diamond  | 600 (DLC)            |
| Luna      | crescent | 600 (DLC)            |
| Gem       | cross    | 650 (DLC)            |
| Octo      | octagon  | 750 (DLC)            |

### Rank Rewards (earned after each win)
| Rank | Threshold (score + health×1000) | Tokens |
|------|----------------------------------|--------|
| S    | ≥ 10,000                         | 500 ◈  |
| A    | ≥ 6,500                          | 300 ◈  |
| B    | ≥ 3,500                          | 150 ◈  |
| C    | ≥ 1,500                          | 75 ◈   |
| D    | < 1,500                          | 25 ◈   |

## Key Libraries
- `storyProgress.ts` — token economy, rank calc, character unlock, story progress (all localStorage)
- `audioEngine.ts` — Web Audio API procedural music generator
- `@tanstack/react-query` — data fetching with caching
- `framer-motion` — UI animations
- `wouter` — client-side routing (NOTE: useLocation only returns pathname; use window.location.search for query params)
- `canvas-confetti` — victory confetti

## Important Caveats
- `wouter`'s `useLocation()` only returns the pathname. Always use `window.location.search` to read query params like `?mode=story&dlc=true`.
- Character seeding: characters are seeded independently from levels (no early-exit guard).
- DLC shape visuals: DLC characters use GameCanvas shape names like "hexagon", "star", "cross", "diamond", "octagon", "crescent" — all rendered via `drawShapeBase()`.
- P2 controls: Arrow keys = move, Enter = dash, Period (.) = ability. P2 death doesn't end the game — only P1 health matters.

## API Routes
- `GET /api/levels` — all levels (with isDlc/isBoss/isMiniBoss flags)
- `GET /api/levels/:id` — single level
- `GET /api/characters` — all characters
- `GET /api/scores/:levelId` — top scores for a level
- `POST /api/scores` — submit a score (auto-ranked)

## Game Modes
- **Story Mode** — locked progression through 5 story chapters
- **Party Mode** — all tracks, no locks
- **Training Mode** — invincible, no scoring, no token rewards
- **DLC Expansion** — bonus boss/chapter levels (requires creator mode OR separate DLC flag)
