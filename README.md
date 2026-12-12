# Hand Shards

A full-screen, real-time hand-tracked particle experience built with React, Vite,
Three.js, and MediaPipe Hands.

Created with AI alongside Hammad.

## Run locally

1. Install Node.js 18 or newer.
2. From this directory, run `npm install`.
3. Run `npm run dev` and open the local URL printed by Vite.
4. Allow camera access when prompted. Camera access requires `localhost` or a
   secure HTTPS origin. If camera access is unavailable, move the pointer to
   steer the particles and use buttons or keys `1`–`4` to select a mode.

MediaPipe's WASM and model files are loaded from jsDelivr at runtime, so the
experience needs an internet connection for hand tracking.

## Project structure

- `src/HandTracker.jsx` — camera setup, MediaPipe Hands lifecycle, and tracking hook
- `src/gesture.js` — four-frame gesture debounce and pose classification
- `src/ParticleField.jsx` — 1,500 instanced metallic particles, damped force integration, gravity, hand forces, and spatially indexed collisions
- `src/Scene.jsx` — React Three Fiber scene, studio environment reflections, lighting, static stars, and restrained bloom
- `src/HUD.jsx` — status, mirrored preview, and gesture controls
- `src/App.jsx` — app state, pointer fallback, keyboard controls, and motion preference
- `src/styles.css` — cinematic full-screen layout and responsive HUD

## Production build

Run `npm run build`; the static production output is written to `dist/`.
