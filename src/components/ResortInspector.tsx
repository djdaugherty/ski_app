"use client";

import { useState } from "react";
import {
  Compass,
  ExternalLink,
  Info,
  Map as MapIcon,
  Maximize2,
  Mountain,
  Navigation,
  Ticket,
} from "lucide-react";
import { formatDuration } from "@/lib/scoring";
import { OriginLocation, ResortEvaluation } from "@/types/ski";
import RunDifficultyIcon from "./RunDifficultyIcon";
import SierraMap from "./SierraMap";
import TrailMapGraphic from "./TrailMapGraphic";

interface ResortInspectorProps {
  selected: ResortEvaluation | null;
  allEvaluations: ResortEvaluation[];
  origin: OriginLocation;
  isWeekend: boolean;
  onSelectResort: (id: string) => void;
  onOpenTrailMap: (id: string) => void;
}

export default function ResortInspector({
  selected,
  allEvaluations,
  origin,
  isWeekend,
  onSelectResort,
  onOpenTrailMap,
}: ResortInspectorProps) {
  const [activeTab, setActiveTab] = useState<"details" | "map">("details");

  if (!selected) {
    return (
      <aside className="inspector-panel">
        <div className="inspector-body">
          <p className="results-count">
            Select a resort from the ranked list to view summit telemetry and route details.
          </p>
        </div>
      </aside>
    );
  }

  const { resort, weather, traffic, scores } = selected;
  const { runBreakdown } = resort;
  const runTotal = Math.max(
    1,
    runBreakdown.beginner +
      runBreakdown.intermediate +
      runBreakdown.advanced +
      runBreakdown.expert
  );
  const maxDailySnow = Math.max(
    4,
    ...weather.daily.map((d) => d.snowfallIn)
  );
  const maxHourlySnow = Math.max(
    0.5,
    ...weather.hourly.map((h) => h.snowfallIn)
  );

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lon}&destination=${resort.lat},${resort.lon}&travelmode=driving`;

  return (
    <aside className="inspector-panel" aria-label="Selected resort inspector and map">
      <div className="inspector-tabs" role="tablist">
        <button
          type="button"
          id="inspector-tab-details"
          role="tab"
          aria-selected={activeTab === "details"}
          className={`inspector-tab-btn ${activeTab === "details" ? "active" : ""}`}
          onClick={() => setActiveTab("details")}
        >
          <Mountain size={15} />
          Resort Deep Dive
        </button>
        <button
          type="button"
          id="inspector-tab-map"
          role="tab"
          aria-selected={activeTab === "map"}
          className={`inspector-tab-btn ${activeTab === "map" ? "active" : ""}`}
          onClick={() => setActiveTab("map")}
        >
          <MapIcon size={15} />
          Sierra Map
        </button>
      </div>

      <div className="inspector-body">
        {activeTab === "map" ? (
          <SierraMap
            resorts={allEvaluations}
            origin={origin}
            selectedResortId={resort.id}
            onSelectResort={(id) => {
              onSelectResort(id);
            }}
          />
        ) : (
          <div>
            <div className="inspector-title-row">
              <div>
                <h2 className="inspector-resort-title">{resort.name}</h2>
                <div className="resort-submeta">
                  <span>{resort.region}</span>
                  <span>·</span>
                  <span>{resort.passDetail}</span>
                </div>
              </div>
              <div className="verdict-score-box" style={{ minWidth: 58, padding: "6px 8px" }}>
                <span className="verdict-score-value" style={{ fontSize: 22 }}>
                  {scores.total}
                </span>
                <span className="verdict-score-label">Score</span>
              </div>
            </div>

            <p className="inspector-character">{resort.character}</p>

            {/* Elevation & Freezing Level Band */}
            <div className="elevation-band">
              <div className="elevation-grid">
                <div>
                  <div className="elev-label">Summit</div>
                  <div className="elev-val">
                    {resort.summitElevationFt.toLocaleString()} ft
                  </div>
                  <div className="elev-sub mono">
                    {Math.round(weather.summitTempF)}°F · {Math.round(weather.gustMph)} mph
                  </div>
                </div>
                <div>
                  <div className="elev-label">Base</div>
                  <div className="elev-val">
                    {resort.baseElevationFt.toLocaleString()} ft
                  </div>
                  <div className="elev-sub mono">
                    {Math.round(weather.baseTempF)}°F · {weather.snowDepthIn}&quot; depth
                  </div>
                </div>
                <div>
                  <div className="elev-label">Terrain</div>
                  <div className="elev-val">
                    {resort.verticalFt.toLocaleString()}&apos; vert
                  </div>
                  <div className="elev-sub">
                    {resort.skiableAcres.toLocaleString()} ac · {resort.lifts} lifts
                  </div>
                </div>
              </div>
              <div className="freezing-indicator">
                <span>
                  Freezing level:{" "}
                  <strong className="mono">
                    {weather.freezingLevelFt.toLocaleString()} ft
                  </strong>
                </span>
                <span
                  className={`tag ${
                    weather.freezingLevelFt <= resort.baseElevationFt
                      ? "tag-good"
                      : weather.freezingLevelFt <= resort.summitElevationFt
                      ? "tag-warn"
                      : "tag-alert"
                  }`}
                >
                  {weather.freezingLevelFt <= resort.baseElevationFt
                    ? "All Snow Base-to-Summit"
                    : weather.freezingLevelFt <= resort.summitElevationFt
                    ? "Mid-Mountain Snow Line"
                    : "Warm / High Snow Line"}
                </span>
              </div>
            </div>

            {/* Estimated Lift Ticket Pricing */}
            <div className="ticket-panel" aria-label="Estimated lift ticket pricing">
              <div className="ticket-price-row">
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Ticket size={15} style={{ color: "var(--accent-cobalt)" }} />
                  <span className="ticket-price-main">
                    ${isWeekend ? resort.weekendTicketUsd : resort.weekdayTicketUsd}
                  </span>
                  <span style={{ fontSize: 12, color: "var(--ink-secondary)", fontWeight: 600 }}>
                    est. {isWeekend ? "weekend" : "weekday"} adult
                  </span>
                </div>
                <span className="ticket-price-alt">
                  {isWeekend
                    ? `Weekday ~$${resort.weekdayTicketUsd}`
                    : `Weekend ~$${resort.weekendTicketUsd}`}
                </span>
              </div>
              <p className="ticket-note">{resort.ticketNote}</p>
            </div>

            {/* Terrain Run Breakdown & Trail Map */}
            <div className="section-heading">
              <span>Trail Map &amp; Run Breakdown</span>
              <span className="mono" style={{ color: "var(--ink-primary)" }}>
                {resort.runs} runs
              </span>
            </div>
            <div className="terrain-panel" aria-label="Run difficulty breakdown and trail map">
              <div className="terrain-bar">
                <div
                  className="terrain-seg terrain-seg-green"
                  style={{ width: `${(runBreakdown.beginner / runTotal) * 100}%` }}
                />
                <div
                  className="terrain-seg terrain-seg-blue"
                  style={{ width: `${(runBreakdown.intermediate / runTotal) * 100}%` }}
                />
                <div
                  className="terrain-seg terrain-seg-black"
                  style={{ width: `${(runBreakdown.advanced / runTotal) * 100}%` }}
                />
                <div
                  className="terrain-seg terrain-seg-expert"
                  style={{ width: `${(runBreakdown.expert / runTotal) * 100}%` }}
                />
              </div>

              <div className="terrain-grid">
                {(
                  [
                    { key: "beginner", label: "Beginner", count: runBreakdown.beginner },
                    { key: "intermediate", label: "Interm.", count: runBreakdown.intermediate },
                    { key: "advanced", label: "Advanced", count: runBreakdown.advanced },
                    { key: "expert", label: "Expert", count: runBreakdown.expert },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="terrain-tile">
                    <span className="terrain-tile-head">
                      <RunDifficultyIcon difficulty={item.key} size={9} />
                      {item.label}
                    </span>
                    <span className="terrain-tile-count">{item.count}</span>
                    <span className="terrain-tile-pct">
                      {Math.round((item.count / runTotal) * 100)}%
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                id="inspector-trail-map-preview"
                className="trail-map-preview-btn"
                onClick={() => onOpenTrailMap(resort.id)}
                title={`Open interactive trail map for ${resort.name}`}
              >
                <TrailMapGraphic resort={resort} compact />
              </button>

              <div className="trail-map-btn-row">
                <button
                  type="button"
                  id="inspector-open-trail-map-btn"
                  className="action-link-btn primary"
                  style={{ cursor: "pointer" }}
                  onClick={() => onOpenTrailMap(resort.id)}
                >
                  <Maximize2 size={13} />
                  Interactive Trail Map
                </button>
                <a
                  href={resort.trailMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-link-btn"
                >
                  <MapIcon size={13} />
                  Official Map
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            {/* Snow Quality Breakdown */}
            <div className="section-heading">
              <span>Snow Quality · {weather.surfaceLabel}</span>
              <span className="mono" style={{ color: "var(--ink-primary)" }}>
                {scores.snow} / 100
              </span>
            </div>
            <ul className="reason-list">
              {selected.snowReasons.map((r, i) => (
                <li key={i} className="reason-item">
                  {r}
                </li>
              ))}
            </ul>

            {/* Weather Breakdown */}
            <div className="section-heading">
              <span>Weather &amp; Lift Wind Risk</span>
              <span className="mono" style={{ color: "var(--ink-primary)" }}>
                {scores.weather} / 100
              </span>
            </div>
            <ul className="reason-list">
              {selected.weatherReasons.map((r, i) => (
                <li key={i} className="reason-item">
                  {r}
                </li>
              ))}
            </ul>

            {/* Traffic & Corridor Breakdown */}
            <div className="section-heading">
              <span>
                Drive &amp; Traffic ({formatDuration(traffic.estimatedMinutes)})
              </span>
              <span className="mono" style={{ color: "var(--ink-primary)" }}>
                {scores.traffic} / 100
              </span>
            </div>
            <ul className="reason-list">
              {selected.trafficReasons.map((r, i) => (
                <li key={i} className="reason-item">
                  {r}
                </li>
              ))}
            </ul>

            <div className="tip-callout">
              <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{traffic.bestDepartureTip}</span>
            </div>

            {/* Hourly Ski-Day Strip */}
            <div className="section-heading">
              <span>Hourly Summit Forecast ({weather.targetDateLabel})</span>
              <span>Temp · Gust · Snow</span>
            </div>
            <div className="hourly-scroll">
              {weather.hourly.slice(0, 9).map((pt) => {
                const barH =
                  pt.snowfallIn > 0
                    ? Math.max(4, Math.round((pt.snowfallIn / maxHourlySnow) * 20))
                    : 0;
                return (
                  <div key={pt.time} className="hourly-col">
                    <span className="hourly-time">{pt.hourLabel}</span>
                    <div className="hourly-snow-bar-wrap" title={`${pt.snowfallIn}" snow`}>
                      {barH > 0 ? (
                        <div
                          className="hourly-snow-bar"
                          style={{ height: `${barH}px` }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 10,
                            height: 2,
                            background: "var(--border-subtle)",
                          }}
                        />
                      )}
                    </div>
                    <span className="hourly-temp">{pt.tempF}°</span>
                    <span className="hourly-wind">{pt.gustMph}m</span>
                  </div>
                );
              })}
            </div>

            {/* 5-Day Snow Outlook */}
            <div className="section-heading">
              <span>Multi-Day Snow Outlook</span>
              <span>Snow · Temp · Gust</span>
            </div>
            <div className="daily-table">
              {weather.daily.map((day) => (
                <div key={day.dateLabel} className="daily-row">
                  <span style={{ fontWeight: 600 }}>{day.dateLabel}</span>
                  <div className="daily-bar-track">
                    <div
                      className="daily-bar-fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((day.snowfallIn / maxDailySnow) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="mono" style={{ fontWeight: 700, textAlign: "right" }}>
                    {day.snowfallIn > 0 ? `${day.snowfallIn.toFixed(1)}"` : "0.0\""}
                  </span>
                  <span
                    className="mono"
                    style={{ color: "var(--ink-secondary)", textAlign: "right", fontSize: 11.5 }}
                  >
                    {day.highTempF}°/{day.lowTempF}°
                  </span>
                </div>
              ))}
            </div>

            {/* Action Links */}
            <div className="inspector-actions">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="action-link-btn primary"
              >
                <Navigation size={14} />
                Google Maps Route
              </a>
              <a
                href={resort.website}
                target="_blank"
                rel="noopener noreferrer"
                className="action-link-btn"
              >
                <Compass size={14} />
                Resort Report
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
