"use client";

import { useState } from "react";
import { formatDuration } from "@/lib/scoring";
import { OriginLocation, ResortEvaluation } from "@/types/ski";

interface SierraMapProps {
  resorts: ResortEvaluation[];
  origin: OriginLocation;
  selectedResortId: string;
  onSelectResort: (id: string) => void;
}

type MapBounds = {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
};

const CALIFORNIA_BOUNDS: MapBounds = {
  minLat: 33.4,
  maxLat: 42.1,
  minLon: -124.5,
  maxLon: -115.6,
};

const TAHOE_BOUNDS: MapBounds = {
  minLat: 38.45,
  maxLat: 39.55,
  minLon: -120.65,
  maxLon: -119.55,
};

// Simplified California state border polygon (lon, lat)
const CA_OUTLINE: Array<[number, number]> = [
  [-124.21, 42.0],
  [-120.0, 42.0],
  [-120.0, 39.0],
  [-114.63, 35.0],
  [-114.62, 32.72],
  [-117.12, 32.53],
  [-118.4, 33.8],
  [-120.64, 34.57],
  [-121.9, 36.6],
  [-122.51, 37.78],
  [-123.75, 39.0],
  [-124.4, 40.44],
  [-124.21, 42.0],
];

// Lake Tahoe water body polygon (lon, lat)
const LAKE_TAHOE_POLY: Array<[number, number]> = [
  [-120.08, 39.24],
  [-119.99, 39.25],
  [-119.93, 39.18],
  [-119.94, 39.04],
  [-119.96, 38.94],
  [-120.06, 38.94],
  [-120.13, 39.01],
  [-120.16, 39.13],
  [-120.14, 39.2],
  [-120.08, 39.24],
];

// Sierra Nevada crest ridge line (lon, lat)
const SIERRA_CREST: Array<[number, number]> = [
  [-122.19, 41.41],
  [-121.4, 40.4],
  [-120.36, 39.32],
  [-120.15, 38.85],
  [-119.95, 38.45],
  [-119.25, 37.85],
  [-118.7, 37.2],
  [-118.29, 36.58],
];

function scoreColor(score: number): string {
  if (score >= 78) return "#157a52";
  if (score >= 62) return "#0d5da6";
  if (score >= 48) return "#b4690e";
  return "#c53b27";
}

export default function SierraMap({
  resorts,
  origin,
  selectedResortId,
  onSelectResort,
}: SierraMapProps) {
  const [zoomMode, setZoomMode] = useState<"california" | "tahoe">("california");
  const bounds = zoomMode === "tahoe" ? TAHOE_BOUNDS : CALIFORNIA_BOUNDS;

  const width = 460;
  const height = 430;
  const padX = 28;
  const padY = 24;

  const project = (lat: number, lon: number): [number, number] => {
    const x =
      padX +
      ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) *
        (width - padX * 2);
    const y =
      height -
      padY -
      ((lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) *
        (height - padY * 2);
    return [x, y];
  };

  const toPath = (pts: Array<[number, number]>, close = false): string => {
    return (
      pts
        .map(([lon, lat], i) => {
          const [x, y] = project(lat, lon);
          return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ") + (close ? " Z" : "")
    );
  };

  const visibleResorts = resorts.filter((item) => {
    if (zoomMode === "california") return true;
    return (
      item.resort.lat >= bounds.minLat - 0.15 &&
      item.resort.lat <= bounds.maxLat + 0.15 &&
      item.resort.lon >= bounds.minLon - 0.15 &&
      item.resort.lon <= bounds.maxLon + 0.15
    );
  });

  const selectedEval =
    resorts.find((r) => r.resort.id === selectedResortId) ?? resorts[0];

  const originInView =
    origin.lat >= bounds.minLat &&
    origin.lat <= bounds.maxLat &&
    origin.lon >= bounds.minLon &&
    origin.lon <= bounds.maxLon;

  const [originX, originY] = project(origin.lat, origin.lon);
  const [selX, selY] = selectedEval
    ? project(selectedEval.resort.lat, selectedEval.resort.lon)
    : [0, 0];

  return (
    <div>
      <div className="map-toolbar">
        <div className="segmented" role="group" aria-label="Map zoom region">
          <button
            type="button"
            id="map-zoom-california"
            className={`segmented-btn ${zoomMode === "california" ? "active" : ""}`}
            onClick={() => setZoomMode("california")}
          >
            All California
          </button>
          <button
            type="button"
            id="map-zoom-tahoe"
            className={`segmented-btn ${zoomMode === "tahoe" ? "active" : ""}`}
            onClick={() => setZoomMode("tahoe")}
          >
            Lake Tahoe Focus
          </button>
        </div>
        <span className="results-count">Click a pin to inspect</span>
      </div>

      <div className="map-frame">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="map-svg"
          role="img"
          aria-label="Interactive California and Lake Tahoe ski resort score map"
        >
          <defs>
            <linearGradient id="oceanGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--map-ocean-1)" />
              <stop offset="100%" stopColor="var(--map-ocean-2)" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width={width} height={height} fill="url(#oceanGrad)" />

          {/* California landmass */}
          <path
            d={toPath(CA_OUTLINE, true)}
            fill="var(--map-land)"
            stroke="var(--map-border)"
            strokeWidth={zoomMode === "tahoe" ? 1.8 : 1.5}
          />

          {/* Sierra Nevada Crest Line */}
          <path
            d={toPath(SIERRA_CREST, false)}
            fill="none"
            stroke="var(--map-crest)"
            strokeWidth="2.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />

          {/* Lake Tahoe Water Body */}
          <path
            d={toPath(LAKE_TAHOE_POLY, true)}
            fill="var(--map-lake)"
            stroke="var(--map-lake-stroke)"
            strokeWidth="1.2"
          />

          {zoomMode === "tahoe" && (
            <text
              x={project(39.07, -120.02)[0]}
              y={project(39.07, -120.02)[1]}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="9"
              fontWeight="700"
              letterSpacing="0.06em"
              opacity="0.92"
            >
              TAHOE
            </text>
          )}

          {/* Route arc from origin to selected resort */}
          {originInView && selectedEval && (
            <line
              x1={originX}
              y1={originY}
              x2={selX}
              y2={selY}
              stroke="var(--accent-cobalt)"
              strokeWidth="2"
              strokeDasharray="5 4"
              opacity="0.78"
            />
          )}

          {/* Origin Marker */}
          {originInView && (
            <g>
              <circle
                cx={originX}
                cy={originY}
                r="7"
                fill="var(--map-origin)"
                stroke="#ffffff"
                strokeWidth="2.2"
              />
              <text
                x={originX}
                y={originY + 18}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="var(--map-label)"
              >
                You
              </text>
            </g>
          )}

          {/* Resort Pins */}
          {visibleResorts.map((item) => {
            const [x, y] = project(item.resort.lat, item.resort.lon);
            const isSelected = item.resort.id === selectedResortId;
            const fill = scoreColor(item.scores.total);

            // Curated label placement in Tahoe Focus mode to prevent pin/label collisions
            const tahoeOffsets: Record<
              string,
              { dx: number; dy: number; anchor: "start" | "end" | "middle" }
            > = {
              boreal: { dx: 0, dy: -15, anchor: "middle" },
              "sugar-bowl": { dx: -14, dy: 5, anchor: "end" },
              palisades: { dx: -14, dy: 4, anchor: "end" },
              "palisades-tahoe": { dx: -14, dy: 4, anchor: "end" },
              northstar: { dx: 0, dy: -14, anchor: "middle" },
              "mt-rose": { dx: 14, dy: -4, anchor: "start" },
              "diamond-peak": { dx: 14, dy: 6, anchor: "start" },
              homewood: { dx: -14, dy: 4, anchor: "end" },
              heavenly: { dx: 14, dy: 4, anchor: "start" },
              "sierra-at-tahoe": { dx: -14, dy: 4, anchor: "end" },
              kirkwood: { dx: 14, dy: 4, anchor: "start" },
              "bear-valley": { dx: 14, dy: 4, anchor: "start" },
            };
            const labelPos =
              zoomMode === "tahoe" && tahoeOffsets[item.resort.id]
                ? tahoeOffsets[item.resort.id]
                : { dx: 14, dy: 3.5, anchor: "start" as const };

            return (
              <g
                key={item.resort.id}
                onClick={() => onSelectResort(item.resort.id)}
                style={{ cursor: "pointer" }}
                role="button"
                tabIndex={0}
                aria-label={`${item.resort.name}, score ${item.scores.total}`}
              >
                {isSelected && (
                  <circle
                    cx={x}
                    cy={y}
                    r="16"
                    fill={fill}
                    opacity="0.22"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? "11.5" : "9"}
                  fill={fill}
                  stroke="#ffffff"
                  strokeWidth={isSelected ? "2.5" : "1.8"}
                />
                <text
                  x={x}
                  y={y + 3.5}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={isSelected ? "9.5" : "8.5"}
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {item.scores.total}
                </text>
                {(zoomMode === "tahoe" || isSelected) && (
                  <text
                    x={x + labelPos.dx}
                    y={y + labelPos.dy}
                    textAnchor={labelPos.anchor}
                    fontSize="10.5"
                    fontWeight={isSelected ? "800" : "600"}
                    fill="var(--map-label)"
                    stroke="var(--map-label-halo)"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {item.resort.shortName}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {selectedEval && (
        <div
          style={{
            marginTop: 12,
            padding: "10px 12px",
            borderRadius: 8,
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
              {selectedEval.resort.name}
            </div>
            <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
              {selectedEval.weather.snowfall24hIn.toFixed(1)}&quot; (24h) ·{" "}
              {Math.round(selectedEval.weather.summitTempF)}°F ·{" "}
              {formatDuration(selectedEval.traffic.estimatedMinutes)} drive
            </div>
          </div>
          <span className="tag tag-cobalt mono">
            Score {selectedEval.scores.total}
          </span>
        </div>
      )}

      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "#157a52" }} /> 78+ Great
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "#0d5da6" }} /> 62–77 Good
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "#b4690e" }} /> 48–61 Fair
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: "#c53b27" }} /> &lt;48 Tough
        </span>
      </div>
    </div>
  );
}
