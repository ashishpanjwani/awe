"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GlobeGL, { type GlobeMethods } from "react-globe.gl";
import { ATLAS_PIN_COLORS, categoryLabel, toCategory } from "@/lib/categories";
import { thumb, rawUrlFromThumb } from "@/lib/thumb";
import type { Wonder } from "@/lib/types";

/// The camera altitude at which the globe spans `share` of the narrower
/// side of a w×h view. globe.gl's camera has a 50° vertical field of view
/// and a globe of radius 100, with altitude in globe radii above the
/// surface; this inverts that projection.
function fitAltitude(w: number, h: number, share: number): number {
  if (!w || !h) return 2.3;
  const t = ((share * Math.min(w, h)) / h) * Math.tan((25 * Math.PI) / 180);
  const x = t / Math.sqrt(1 + t * t);
  return 1 / x - 1;
}

// Accessors live outside the component so they never change: globe.gl
// rebuilds every marker whenever `htmlElement` is a new function, and a
// marker rebuilt between press and release swallows the click.
const pinLat = (d: object) => (d as Wonder).place.lat;
const pinLng = (d: object) => (d as Wonder).place.lon;
const pinVisibility = (el: HTMLElement, visible: boolean) => el.classList.toggle("is-hidden", !visible);

export interface FlyTarget {
  key: string;
  lat: number;
  lng: number;

}

export interface GlobeViewProps {
  wonders: Wonder[];
  selectedId: string | null;
  todayId: string | null;
  highlightId: string | null;
  /// Fly here whenever `key` changes (opening a collection, say).
  flyTo: FlyTarget | null;
  onSelect: (w: Wonder) => void;
  onDeselect?: () => void;
  onReady: () => void;
}

/// The globe: the blue marble on a slow spin, each story a round photo
/// pinned where it happened, ringed in its category's colour.
export default function GlobeView({ wonders, selectedId, todayId, highlightId, flyTo, onSelect, onDeselect, onReady }: GlobeViewProps) {
  const ref = useRef<GlobeMethods | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  // Hover pauses the spin straight on the controls rather than through
  // state, so pointing at a pin doesn't re-render the globe under it.
  const hovering = useRef(false);
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const syncSpin = () => {
    const c = ref.current?.controls();
    if (c) c.autoRotate = !selectedRef.current && !hovering.current;
  };

  // Markers are real DOM nodes, made once per story and kept, so selection
  // and hover only flip classes instead of rebuilding them.
  const markers = useRef(new Map<string, HTMLDivElement>());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const byId = useMemo(() => new Map(wonders.map((w) => [w.id, w])), [wonders]);
  // The whole world at rest, and a little closer for an open story; both
  // fitted to the space, so it never runs under the header or off a phone.
  const restAltitude = fitAltitude(size.w, size.h, 0.78);
  const storyAltitude = fitAltitude(size.w, size.h, 0.86);
  const fittedFor = useRef("");

  const markerFor = (w: Wonder): HTMLDivElement => {
    const cached = markers.current.get(w.id);
    if (cached) {
      applyMarks(cached, w.id);
      return cached;
    }
    const wrap = document.createElement("div");
    wrap.className = "awe-pin";
    wrap.style.setProperty("--ring", ATLAS_PIN_COLORS[toCategory(w.category)]);

    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "awe-pin-dot";
    dot.setAttribute("aria-label", `${w.title}, ${w.place.country} (${categoryLabel(w.category)})`);
    if (w.imageUrl) {
      const img = document.createElement("img");
      img.src = thumb(w.imageUrl, 96);
      img.alt = "";
      img.decoding = "async";
      // Fall back to the raw Storage URL if `/cdn-cgi/image` fails; otherwise remove broken images so the ring remains visible.
      img.onerror = () => {
        const fallback = rawUrlFromThumb(img.src);
        if (fallback && img.src !== fallback) {
          img.src = fallback;
          return;
        }
        img.remove();
      };
      dot.appendChild(img);
    }
    // globe.gl turns every press on its container into a background click,
    // fired a frame after release, which would deselect the story this pin
    // just opened. A press that never reaches the container isn't counted.
    dot.addEventListener("pointerdown", (e) => e.stopPropagation());
    dot.addEventListener("click", (e) => {
      e.stopPropagation();
      onSelectRef.current(w);
    });
    dot.addEventListener("pointerenter", () => {
      hovering.current = true;
      syncSpin();
    });
    dot.addEventListener("pointerleave", () => {
      hovering.current = false;
      syncSpin();
    });

    const label = document.createElement("span");
    label.className = "awe-pin-label";
    label.textContent = w.title;

    wrap.append(dot, label);
    markers.current.set(w.id, wrap);
    applyMarks(wrap, w.id);
    return wrap;
  };

  // Selection, highlight and today's tag are classes on the kept nodes,
  // applied when the globe first asks for a marker and again on change.
  const marks = useRef({ selectedId, highlightId, todayId });
  marks.current = { selectedId, highlightId, todayId };
  const applyMarks = (el: HTMLDivElement, id: string) => {
    const m = marks.current;
    el.classList.toggle("is-selected", id === m.selectedId);
    el.classList.toggle("is-highlight", id === m.highlightId);
    const tag = el.querySelector(".awe-pin-today");
    if (id === m.todayId && !tag) {
      const t = document.createElement("span");
      t.className = "awe-pin-today";
      t.textContent = "TODAY";
      el.appendChild(t);
    } else if (id !== m.todayId && tag) {
      tag.remove();
    }
  };
  useEffect(() => {
    markers.current.forEach(applyMarks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, highlightId, todayId]);

  // Fly to whatever was opened, keeping the reader's zoom if they're
  // already closer; pull smoothly back out when deselected.
  const prevSelected = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const g = ref.current;
    if (!g) return;
    if (selectedId) {
      const w = byId.get(selectedId);
      if (w) {
        g.pointOfView({ lat: w.place.lat, lng: w.place.lon, altitude: Math.min(g.pointOfView().altitude, storyAltitude) }, 1100);
      }
    } else if (prevSelected.current) {
      g.pointOfView({ altitude: restAltitude }, 900);
    }
    prevSelected.current = selectedId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedId, byId]);

  // A resized window (or a panel opening beside it) changes the space, so
  // refit the distance, still aimed at the open story if there is one. Only
  // on a real change of size: refitting on every render would cut short the
  // flight to a story that has just been opened.
  useEffect(() => {
    const key = `${size.w}x${size.h}`;
    if (!ready || fittedFor.current === key) return;
    fittedFor.current = key;
    const w = selectedId ? byId.get(selectedId) : undefined;
    ref.current?.pointOfView(
      w ? { lat: w.place.lat, lng: w.place.lon, altitude: storyAltitude } : { altitude: restAltitude },
      400
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, size.w, size.h]);

  useEffect(() => {
    if (!ready || !flyTo) return;
    ref.current?.pointOfView({ lat: flyTo.lat, lng: flyTo.lng, altitude: restAltitude }, 1200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, flyTo?.key]);

  // Spin while browsing; hold still while a story is open or the pointer
  // is on a marker, so it doesn't slide away from the cursor.
  useEffect(() => {
    syncSpin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedId]);

  const markerForRef = useRef(markerFor);
  markerForRef.current = markerFor;
  const htmlElement = useCallback((d: object) => markerForRef.current(d as Wonder), []);
  const onDeselectRef = useRef(onDeselect);
  onDeselectRef.current = onDeselect;
  const onGlobeClick = useCallback(() => onDeselectRef.current?.(), []);

  return (
    <div
      ref={box}
      className={`absolute inset-0 cursor-grab transition-opacity duration-700 ease-out active:cursor-grabbing ${
        ready ? "opacity-100" : "opacity-0"
      }`}
    >
      {size.w > 0 ? (
        <GlobeGL
          ref={ref}
          width={size.w}
          height={size.h}
          backgroundColor="rgba(0,0,0,0)"
          globeImageUrl="/images/earth_blue_marble.jpg"
          showAtmosphere
          atmosphereColor="#BFE0F0"
          atmosphereAltitude={0.16}
          htmlElementsData={wonders}
          htmlLat={pinLat}
          htmlLng={pinLng}
          htmlAltitude={0.01}
          htmlElement={htmlElement}
          htmlTransitionDuration={0}
          htmlElementVisibilityModifier={pinVisibility}
          onGlobeClick={onGlobeClick}
          onGlobeReady={() => {
            const g = ref.current;
            if (g) {
              g.pointOfView({ lat: 22, lng: 20, altitude: restAltitude }, 0);
              fittedFor.current = `${size.w}x${size.h}`;
              const c = g.controls();
              c.autoRotate = true;
              c.autoRotateSpeed = 0.35;
              c.enableDamping = true;
              c.minDistance = 130;
              c.maxDistance = 700;
            }
            setReady(true);
            onReady();
          }}
        />
      ) : null}
    </div>
  );
}
