"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { PinIcon } from "@/components/jettison/icons";
import { MAP_STYLE } from "@/components/jettison/map-style";
import { cx } from "@/lib/cx";

export type MapPin = { id: string; name: string; dates: string; lat: number; lng: number };

/**
 * Trips on a real map: pan, pinch, zoom, and a pin per trip that opens its
 * card. Everything on it is also in the list, so nobody needs the map. The
 * library loads only when a map is on screen.
 */
export function ExploreMap({ pins, className }: { pins: MapPin[]; className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const element = container.current;
    // Hidden by the layout (the phone list view): don't load what isn't seen.
    if (!element || element.offsetParent === null) return;
    let map: MapLibre | null = null;
    let gone = false;

    void import("maplibre-gl")
      .then((maplibre) => {
        if (gone) return;
        maplibre.setWorkerUrl("/map/worker.mjs");
        map = new maplibre.Map({
          container: element,
          style: MAP_STYLE,
          center: [0, 25],
          zoom: 0.8,
          maxZoom: 14,
          attributionControl: { compact: false },
          // One finger scrolls the page, two move the map.
          cooperativeGestures: true,
          dragRotate: false,
          pitchWithRotate: false,
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");

        const bounds = new maplibre.LngLatBounds();
        for (const pin of pins) {
          const button = document.createElement("button");
          button.type = "button";
          button.setAttribute("aria-label", pin.name);
          button.className = "flex h-11 w-11 items-end justify-center text-ember";
          createRoot(button).render(<PinIcon className="h-8 w-8 fill-paper drop-shadow" />);

          const card = document.createElement("a");
          card.href = `/trips/${pin.id}`;
          card.className = "block min-w-40 p-1 font-sans";
          const name = document.createElement("span");
          name.className = "block font-display text-base leading-tight text-ink";
          name.textContent = pin.name;
          const dates = document.createElement("span");
          dates.className = "mt-0.5 block text-xs text-secondary";
          dates.textContent = pin.dates;
          card.append(name, dates);

          new maplibre.Marker({ element: button, anchor: "bottom" })
            .setLngLat([pin.lng, pin.lat])
            .setPopup(new maplibre.Popup({ offset: 40, closeButton: false }).setDOMContent(card))
            .addTo(map);
          bounds.extend([pin.lng, pin.lat]);
        }
        if (pins.length > 0) map.fitBounds(bounds, { padding: 64, maxZoom: 6, duration: 0 });
        map.once("load", () => setState("ready"));
        map.once("error", () => setState((now) => (now === "ready" ? now : "failed")));
      })
      .catch(() => setState("failed"));

    return () => {
      gone = true;
      map?.remove();
    };
  }, [pins]);

  return (
    <div className={cx("relative overflow-hidden rounded-xl border border-hairline bg-map", className)}>
      <div ref={container} role="region" aria-label="Map of public trips" className="h-full w-full" />
      {state === "failed" ? (
        <p role="status" className="absolute inset-x-4 top-4 rounded-lg bg-paper/95 p-3 text-sm text-secondary">
          The map background didn&apos;t load. The trips are all in the list.
        </p>
      ) : null}
    </div>
  );
}
