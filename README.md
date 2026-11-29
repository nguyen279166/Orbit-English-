# Orbit English

A local-first English learning cockpit. The current prototype has a draggable Three.js scene, short listening/speaking/writing exercises, and a study log stored in the browser.

## Run the prototype

Requires Node.js 22 (22.12 or later) and npm.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open <http://127.0.0.1:5173/>. Verify the production bundle with `npm.cmd run build`.

The backend, contextual flashcards, Video Lab, and AI Coach are planned, not implemented. See the [roadmap](docs/PLAN.md) and [handoff](docs/STATUS.md).
