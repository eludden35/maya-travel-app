import type { StyleSpecification } from "maplibre-gl";

/**
 * The map in the paper palette. Tiles, fonts and the attribution come from
 * OpenFreeMap (no key, no account), in the OpenMapTiles schema. The colors
 * repeat the tokens in app/globals.css: a canvas can't read CSS variables.
 */

export const TILES_ORIGIN = "https://tiles.openfreemap.org";

const PAPER = "#faf7f2";
const LAND = "#f3ead8";
const GREEN = "#e4e0c8";
const WATER = "#c9d8df";
const LINE = "#cdbd9f";
const LABEL = "#5a4f3f";

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: `${TILES_ORIGIN}/fonts/{fontstack}/{range}.pbf`,
  sources: { tiles: { type: "vector", url: `${TILES_ORIGIN}/planet` } },
  layers: [
    { id: "land", type: "background", paint: { "background-color": LAND } },
    {
      id: "green",
      type: "fill",
      source: "tiles",
      "source-layer": "landcover",
      filter: ["match", ["get", "class"], ["wood", "grass"], true, false],
      paint: { "fill-color": GREEN, "fill-opacity": 0.6 },
    },
    {
      id: "park",
      type: "fill",
      source: "tiles",
      "source-layer": "park",
      paint: { "fill-color": GREEN, "fill-opacity": 0.6 },
    },
    {
      id: "water",
      type: "fill",
      source: "tiles",
      "source-layer": "water",
      paint: { "fill-color": WATER },
    },
    {
      id: "roads",
      type: "line",
      source: "tiles",
      "source-layer": "transportation",
      minzoom: 6,
      filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false],
      paint: {
        "line-color": PAPER,
        "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.6, 14, 5],
      },
    },
    {
      id: "streets",
      type: "line",
      source: "tiles",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["match", ["get", "class"], ["tertiary", "minor"], true, false],
      paint: { "line-color": PAPER, "line-width": 1.5 },
    },
    {
      id: "borders",
      type: "line",
      source: "tiles",
      "source-layer": "boundary",
      filter: ["<=", ["get", "admin_level"], 4],
      paint: {
        "line-color": LINE,
        "line-width": ["match", ["get", "admin_level"], 2, 1.2, 0.6],
        "line-dasharray": [3, 2],
      },
    },
    {
      id: "places",
      type: "symbol",
      source: "tiles",
      "source-layer": "place",
      filter: ["match", ["get", "class"], ["country", "state", "city", "town"], true, false],
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["match", ["get", "class"], "country", 14, "state", 12, "city", 13, 11],
        "text-transform": ["match", ["get", "class"], ["country", "state"], "uppercase", "none"],
        "text-letter-spacing": ["match", ["get", "class"], ["country", "state"], 0.15, 0],
        "text-max-width": 8,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 20],
      },
      paint: { "text-color": LABEL, "text-halo-color": PAPER, "text-halo-width": 1.2 },
    },
  ],
};
