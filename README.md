# Tanmay’s Archipelago

The portfolio starts at `/sea/`. The root page redirects there. Visitors can read the Quick Portfolio or explore the same content by boat.

## Run locally

Use Node.js 22.18 or newer.

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
```

`npm exec vite preview -- --host 127.0.0.1` serves the production build in `dist/`.

### Play on a Windows laptop with two GPUs

Run `npm run play:1080p` with Google Chrome installed. This builds the game, starts a local server on port 4175 and opens a fullscreen Chrome window requesting the high-performance GPU. Choose Explore to sail. Use a 1920×1080 display mode for native 1080p. Frame rate depends on the GPU Chrome selects and the scene.

The launcher keeps its own Chrome profile in `%LOCALAPPDATA%\Archipelago\Chrome` so it can request a separate GPU process without changing your regular browser or Windows settings. Close the game window with Alt+F4 to stop the server.

## Project layout

| Path | What belongs here |
| --- | --- |
| `sea/index.html`, `src/app/` | HTML entry, Quick Portfolio, URL and history handling, and page styles |
| `src/content/` | Approved portfolio content shared by the HTML pages and in-world exhibits |
| `src/sea/renderer.ts`, `src/sea/harbour.ts` | WebGL scene setup, frame updates, and scene assembly |
| `src/sea/world/` | Island positions, coast outlines, site frames, and shared harbour props |
| `src/sea/locations/`, `src/sea/exhibits/` | Individual island models and interactive dock exhibits. Home Harbour has its own subfolder. |
| `src/sea/navigation/`, `src/sea/boat/`, `src/sea/racing/` | Boat controls, collision, camera, charts, launch geometry, and the race course |
| `src/sea/terrain/`, `src/sea/vegetation/` | Shore and rock geometry, planting, and vegetation loading |
| `src/sea/water/`, `src/sea/rendering/` | Waves, foam, wakes, buoyancy, lighting, atmosphere, and visibility |
| `src/sea/debug/`, `design/` | Development views and original design references |
| `src/assets/`, `public/` | Runtime models, generated modules, and page imagery |
| `asset-sources/`, `scripts/` | Offline model inputs, asset credits, and asset bakers |
| `tests/` | Unit and integration tests |

## Development views

- `/sea/?debug=survey&waveTime=0` shows the annotated route and collision survey.
- `/sea/?debug=terrain&waveTime=0` shows the overhead terrain.
- `/sea/?debug=layout&overlay` opens the layout view with the reference map. Press **O** to toggle the overlay and **L** to toggle location labels.

## Rebuild assets

```sh
node scripts/bake-vegetation.mjs
node scripts/bake-home-modules.mjs
node scripts/bake-waterfront-modules.mjs
```

The bakers write runtime assets to `src/assets/`. The original Home Harbour models, attribution, and license are in `asset-sources/home/`. Local verification images and browser logs go in the ignored `evidence/` directory.
