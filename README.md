# Flashlight Escape

A browser-based first-person 3D horror exploration game built with Three.js. The intended game supports solo play or online rooms of 2, 3, or 4 players.

## Current prototype
- Real 3D first-person scene with a dark abandoned house.
- Flashlight cone, shadows, fog, dust particles and ambient sound.
- WASD + mouse on desktop; touch joystick + drag-to-look on mobile.
- Random hidden key location each round, proximity reveal, and exit-door win condition.
- No monster, enemy, or chase mechanics.
- Target party sizes: 1, 2, 3, or 4 players. Solo mode must work without creating or joining an online room; multiplayer rooms support 2–4 players.

## Run locally
This is a static site. Open it through any local static server (for example, VS Code Live Server) so JavaScript modules load correctly. No package installation or paid account is required.

## Deploy to Cloudflare Pages
1. Create a Pages project and connect this GitHub repository.
2. Use **main** as the production branch.
3. Set the build command to blank / none.
4. Set the build output directory to `/` (repository root).
5. Deploy.

The Three.js module is loaded from jsDelivr CDN. The game itself has no paid APIs or asset subscriptions.

## Roadmap
The current commit is the first playable single-player 3D foundation. The next milestone is a player-count / room lobby supporting 1, 2, 3, or 4 players, followed by online synchronization for 2–4 players using a Cloudflare Worker and Durable Objects. Solo mode remains available without networking. Multiplayer is not implemented yet. Keep Cloudflare usage on the free plan; do not enable paid services or billing upgrades without explicit approval.
