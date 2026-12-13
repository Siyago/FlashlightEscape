# Flashlight Escape

A browser-based first-person 3D horror exploration game built with Three.js. It supports solo play and online rooms for 2, 3, or 4 players.

## Features
- 3D first-person abandoned house, flashlight, shadows, fog, dust and ambient sound.
- Desktop keyboard/mouse and mobile touch controls.
- Solo play without a network room.
- Online rooms for 2–4 players, with synchronized player positions and a shared key objective.
- No monster, enemy, or chase mechanics.

## Deploy
The game website and multiplayer room server are deployed together as one Cloudflare Worker. Static files are in `public/`; the Worker and Durable Object are in `worker/src/index.js`.

From the repository root, deploy with:
```bash
npm install
npx wrangler deploy
```

The root `wrangler.jsonc` configures the static asset binding and SQLite-backed Durable Object class `GameRoom`. After deployment, open the Worker URL. The game UI and multiplayer API use the same origin, so players do not need to enter a separate server URL.

Three.js and fonts load from public CDNs. No D1 or R2 is used. Cloudflare free usage limits apply; do not enable paid billing without explicit approval.

## Current status
The single-player 3D foundation and multiplayer lobby/server are implemented. Test the full online flow with two devices before treating multiplayer as production-ready.
