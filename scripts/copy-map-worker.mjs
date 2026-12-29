#!/usr/bin/env node
/*
 * Puts MapLibre's web worker where the browser can load it from this origin
 * (`/map/worker.mjs`), so the content security policy needs no `blob:`
 * workers. Runs before `next dev` and `next build`; the copy isn't committed.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(import.meta.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs"));
mkdirSync("public/map", { recursive: true });
copyFileSync(from, "public/map/worker.mjs");
