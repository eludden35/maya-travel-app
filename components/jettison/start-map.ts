import type { Map as MapLibre, MapOptions } from "maplibre-gl";

import { MAP_STYLE } from "@/components/jettison/map-style";

/** Geoapify's free plan asks for this wherever its places are shown. OpenStreetMap's credit comes with the tiles. */
const PLACES_CREDIT =
  '<a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Powered by Geoapify</a>';

/** Load the map library, which only happens once a map is on screen, and start a map the way all of ours work. */
export async function startMap(container: HTMLElement, options: Omit<Partial<MapOptions>, "container" | "style">) {
  const maplibre = await import("maplibre-gl");
  maplibre.setWorkerUrl("/map/worker.mjs");
  const map: MapLibre = new maplibre.Map({
    container,
    style: MAP_STYLE,
    maxZoom: 14,
    attributionControl: { compact: false, customAttribution: PLACES_CREDIT },
    // One finger scrolls the page, two move the map.
    cooperativeGestures: true,
    dragRotate: false,
    pitchWithRotate: false,
    ...options,
  });
  map.touchZoomRotate.disableRotation();
  return { maplibre, map };
}
