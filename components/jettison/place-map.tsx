"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { PinIcon } from "@/components/jettison/icons";
import { startMap } from "@/components/jettison/start-map";
import { cx } from "@/lib/cx";
import { PLACE_ZOOM, type MapPlace } from "@/lib/place-types";

/**
 * One place with a pin, zoomed to fit it: a city, or a whole country. The
 * place is always named in text beside it, so nobody needs the map. Give it
 * a `key` that changes with the place.
 */
export function PlaceMap({
  place,
  label,
  still = false,
  className,
}: {
  place: MapPlace;
  label: string;
  /** A picture of where it is, not something to move around. */
  still?: boolean;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const { lat, lng, kind, area } = place;
  const [west, south, east, north] = area ? [area.west, area.south, area.east, area.north] : [];

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let map: MapLibre | null = null;
    let gone = false;
    void startMap(element, { center: [lng, lat], zoom: PLACE_ZOOM[kind], interactive: !still })
      .then((started) => {
        map = started.map;
        if (gone) return map.remove();
        if (!still) map.addControl(new started.maplibre.NavigationControl({ showCompass: false }), "top-right");
        if (west !== undefined && south !== undefined && east !== undefined && north !== undefined) {
          map.fitBounds([west, south, east, north], { padding: 24, maxZoom: 12, duration: 0 });
        }
        const pin = document.createElement("span");
        pin.className = "block text-ember";
        createRoot(pin).render(<PinIcon className="h-8 w-8 fill-paper drop-shadow" />);
        new started.maplibre.Marker({ element: pin, anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);
        // The library names every marker "Map marker"; the map's own label says what it is.
        pin.setAttribute("aria-hidden", "true");
        let ready = false;
        map.once("load", () => (ready = true));
        map.once("error", () => {
          if (!ready) setFailed(true);
        });
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      map?.remove();
    };
  }, [lat, lng, kind, west, south, east, north, still]);

  return (
    <div className={cx("relative overflow-hidden rounded-xl border border-hairline bg-map [&_.maplibregl-ctrl-attrib]:text-[11px]/4", className)}>
      <div ref={container} role="region" aria-label={`Map of ${label}`} className="h-full w-full" />
      {failed ? (
        <p role="status" className="absolute inset-x-4 top-4 rounded-lg bg-paper/95 p-3 text-sm text-secondary">
          The map background didn&apos;t load. The place is saved all the same.
        </p>
      ) : null}
    </div>
  );
}
