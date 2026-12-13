# Flashlight Escape

A browser-based first-person 3D horror exploration prototype built with Three.js.

## Current prototype
- Real 3D first-person scene with a dark abandoned house.
- Flashlight cone, shadows, fog, dust particles and ambient sound.
- WASD + mouse on desktop; touch joystick + drag-to-look on mobile.
- Random hidden key location each round, proximity reveal, and exit-door win condition.
- No monster, enemy, or chase mechanics.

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
The current commit is the first playable single-player 3D foundation. The next milestone is online rooms for 2–4 players using a Cloudflare Worker and Durable Objects. Multiplayer is not implemented yet. Keep Cloudflare usage on the free plan; do not enable paid services or billing upgrades without explicit approval.
