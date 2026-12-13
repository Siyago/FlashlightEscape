# Flashlight Escape

A browser-based first-person 3D horror exploration game built with Three.js. It supports solo play and online rooms for 2, 3, or 4 players.

## Game features
- Real 3D first-person scene with an abandoned house.
- Flashlight cone, shadows, fog, dust particles and ambient sound.
- WASD + mouse on desktop; touch joystick + drag-to-look on mobile.
- Solo mode works without a network connection.
- Multiplayer lobby: create a room for 2, 3, or 4 players, share its six-character code, and join from another device.
- Players appear as 3D characters and their movement is synchronized.
- One shared random key location per multiplayer round; the first player to pick it up triggers the shared escape objective.
- No monster, enemy, or chase mechanics.

## Deploy the game website (Cloudflare Pages)
1. Create a Pages project and connect this GitHub repository.
2. Use `main` as the production branch.
3. Set the build command to blank / none.
4. Set the build output directory to `/` (repository root).
5. Deploy.

Three.js is loaded from jsDelivr CDN. The game itself has no paid APIs or asset subscriptions.

## Deploy the multiplayer room server (Cloudflare Workers)
The multiplayer server is separate from the static Pages website.

1. In Cloudflare, open **Workers & Pages** and create a Worker named `flashlight-escape-rooms`.
2. Deploy the contents of `worker/src/index.js` with the root `wrangler.jsonc` configuration. The config binds the SQLite-backed Durable Object class `GameRoom`.
3. Deploy the Worker, then copy its `workers.dev` URL.
4. Open the game website, choose **اللعب الجماعي**, and paste that Worker URL into **رابط خادم اللعب**. The URL is saved in the browser for later sessions.
5. Create a room, choose 2–4 players, and share the six-character code. Other players enter the same Worker URL and code.

For a CLI deployment from a computer with Node.js installed:
```bash
npm install
npx wrangler deploy
```

The Durable Object uses the SQLite storage backend, which is available on Cloudflare Workers Free. Free usage limits apply; when a free limit is reached, further operations may fail until the limit resets. Do not upgrade to a paid plan or enable billing without explicit approval.

## Current status
The single-player 3D foundation and multiplayer lobby/server implementation are in the repository. The multiplayer Worker still needs to be deployed and the full online flow needs a live two-device test before calling multiplayer production-ready.
