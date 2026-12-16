"use client";

import { useState } from "react";
import { ExternalLink, Map, X } from "lucide-react";
import { RunDifficulty, SkiResort } from "@/types/ski";
import RunDifficultyIcon from "./RunDifficultyIcon";
import TrailMapGraphic from "./TrailMapGraphic";

interface TrailMapModalProps {
  resort: SkiResort;
  onClose: () => void;
}

const DIFFICULTY_META: Array<{
  key: RunDifficulty;
  label: string;
  shortLabel: string;
}> = [
  { key: "beginner", label: "Beginner", shortLabel: "Green" },
  { key: "intermediate", label: "Intermediate", shortLabel: "Blue" },
  { key: "advanced", label: "Advanced", shortLabel: "Black" },
  { key: "expert", label: "Expert", shortLabel: "Dbl Black" },
];

export default function TrailMapModal({ resort, onClose }: TrailMapModalProps) {
  const [activeDifficulty, setActiveDifficulty] = useState<RunDifficulty | "all">(
    "all"
  );
  const [hoveredRun, setHoveredRun] = useState<string | null>(null);

  const { runBreakdown, runs } = resort;
  const total = Math.max(
    1,
    runBreakdown.beginner +
      runBreakdown.intermediate +
      runBreakdown.advanced +
      runBreakdown.expert
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trail-map-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="trail-map-modal-title" className="modal-title">
              {resort.name} — Trail Map &amp; Run Breakdown
            </h2>
            <span className="results-count mono">
              {runs} total runs · {resort.lifts} lifts ·{" "}
              {resort.skiableAcres.toLocaleString()} acres ·{" "}
              {resort.verticalFt.toLocaleString()}&apos; vertical
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <a
              href={resort.trailMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              id="official-trail-map-link"
              className="action-link-btn primary"
              style={{ padding: "0 12px", height: 32, fontSize: 12 }}
            >
              <Map size={13} />
              Official Trail Map
              <ExternalLink size={12} />
            </a>
            <button
              type="button"
              id="trail-map-modal-close"
              className="modal-close"
              onClick={onClose}
              aria-label="Close trail map"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* Proportional Terrain Mix Bar + Interactive Difficulty Filter */}
          <div className="terrain-bar" aria-label="Terrain difficulty proportions">
            <div
              className="terrain-seg terrain-seg-green"
              style={{ width: `${(runBreakdown.beginner / total) * 100}%` }}
              title={`Beginner: ${runBreakdown.beginner} runs`}
            />
            <div
              className="terrain-seg terrain-seg-blue"
              style={{ width: `${(runBreakdown.intermediate / total) * 100}%` }}
              title={`Intermediate: ${runBreakdown.intermediate} runs`}
            />
            <div
              className="terrain-seg terrain-seg-black"
              style={{ width: `${(runBreakdown.advanced / total) * 100}%` }}
              title={`Advanced: ${runBreakdown.advanced} runs`}
            />
            <div
              className="terrain-seg terrain-seg-expert"
              style={{ width: `${(runBreakdown.expert / total) * 100}%` }}
              title={`Expert: ${runBreakdown.expert} runs`}
            />
          </div>

          <div className="trail-filter-bar" role="group" aria-label="Filter map runs by difficulty">
            <button
              type="button"
              id="trail-filter-all"
              className={`chip-btn ${activeDifficulty === "all" ? "active" : ""}`}
              onClick={() => setActiveDifficulty("all")}
            >
              All Runs ({runs})
            </button>
            {DIFFICULTY_META.map((item) => {
              const count = runBreakdown[item.key];
              const pct = Math.round((count / total) * 100);
              return (
                <button
                  key={item.key}
                  type="button"
                  id={`trail-filter-${item.key}`}
                  className={`chip-btn trail-chip ${
                    activeDifficulty === item.key ? "active" : ""
                  }`}
                  onClick={() => setActiveDifficulty(item.key)}
                >
                  <RunDifficultyIcon difficulty={item.key} size={10} />
                  <span>
                    {item.label}:{" "}
                    <strong className="mono">
                      {count}
                    </strong>{" "}
                    ({pct}%)
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive Schematic Trail Map */}
          <TrailMapGraphic
            resort={resort}
            activeDifficulty={activeDifficulty}
            hoveredRun={hoveredRun}
            onHoverRun={setHoveredRun}
          />

          {/* Named Mountain Zones & Signature Runs Directory */}
          <div className="section-heading" style={{ marginTop: 16 }}>
            <span>Mountain Zones &amp; Signature Trails</span>
            <span>Hover a trail to highlight on map</span>
          </div>
          <div className="zone-runs-grid">
            {resort.zones.map((zone) => {
              const visibleRuns =
                activeDifficulty === "all"
                  ? zone.signatureRuns
                  : zone.signatureRuns.filter(
                      (r) => r.difficulty === activeDifficulty
                    );
              return (
                <div key={zone.name} className="zone-card">
                  <div className="zone-card-head">
                    <span className="zone-card-title">{zone.name}</span>
                    <span className="mono zone-card-elev">
                      {zone.elevationFt.toLocaleString()}&apos;
                    </span>
                  </div>
                  {visibleRuns.length === 0 ? (
                    <div className="results-count" style={{ fontSize: 12 }}>
                      No signature trails of this rating in zone.
                    </div>
                  ) : (
                    <ul className="zone-run-list">
                      {visibleRuns.map((run) => (
                        <li
                          key={run.name}
                          className={`zone-run-item ${
                            hoveredRun === run.name ? "hovered" : ""
                          }`}
                          onMouseEnter={() => setHoveredRun(run.name)}
                          onMouseLeave={() => setHoveredRun(null)}
                        >
                          <RunDifficultyIcon difficulty={run.difficulty} size={10} />
                          <span>{run.name}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
