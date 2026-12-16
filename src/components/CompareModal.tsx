"use client";

import { X } from "lucide-react";
import { formatDuration } from "@/lib/scoring";
import { ResortEvaluation } from "@/types/ski";
import RunDifficultyIcon from "./RunDifficultyIcon";

interface CompareModalProps {
  resorts: ResortEvaluation[];
  isWeekend: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
}

export default function CompareModal({
  resorts,
  isWeekend,
  onClose,
  onRemove,
}: CompareModalProps) {
  if (resorts.length === 0) return null;

  const maxTotal = Math.max(...resorts.map((r) => r.scores.total));
  const maxSnow = Math.max(...resorts.map((r) => r.scores.snow));
  const maxWeather = Math.max(...resorts.map((r) => r.scores.weather));
  const maxTraffic = Math.max(...resorts.map((r) => r.scores.traffic));
  const maxFresh24 = Math.max(...resorts.map((r) => r.weather.snowfall24hIn));
  const minDrive = Math.min(...resorts.map((r) => r.traffic.estimatedMinutes));
  const minGust = Math.min(...resorts.map((r) => r.weather.gustMph));
  const maxVert = Math.max(...resorts.map((r) => r.resort.verticalFt));
  const maxRuns = Math.max(...resorts.map((r) => r.resort.runs));
  const minTicket = Math.min(
    ...resorts.map((r) =>
      isWeekend ? r.resort.weekendTicketUsd : r.resort.weekdayTicketUsd
    )
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="compare-modal-title" className="modal-title">
              Head-to-Head Resort Comparison
            </h2>
            <span className="results-count">
              Green cells highlight the leader for each metric.
            </span>
          </div>
          <button
            type="button"
            id="compare-modal-close"
            className="modal-close"
            onClick={onClose}
            aria-label="Close comparison"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <table className="compare-table">
            <thead>
              <tr>
                <th style={{ width: 175 }}>Metric</th>
                {resorts.map((item) => (
                  <th key={item.resort.id}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <span>{item.resort.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemove(item.resort.id)}
                        style={{
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          color: "var(--ink-muted)",
                          padding: 2,
                        }}
                        aria-label={`Remove ${item.resort.name}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 500, color: "var(--ink-muted)" }}>
                      {item.resort.region} · {item.resort.pass}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Overall Score</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.scores.total === maxTotal ? "compare-winner" : ""}`}
                    style={{ fontSize: 17 }}
                  >
                    {item.scores.total} / 100
                  </td>
                ))}
              </tr>
              <tr>
                <th>Est. Lift Ticket ({isWeekend ? "Wknd" : "Wkdy"})</th>
                {resorts.map((item) => {
                  const price = isWeekend
                    ? item.resort.weekendTicketUsd
                    : item.resort.weekdayTicketUsd;
                  return (
                    <td
                      key={item.resort.id}
                      className={`mono ${price === minTicket ? "compare-winner" : ""}`}
                    >
                      ${price} / day
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th>Snow Quality Score</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.scores.snow === maxSnow ? "compare-winner" : ""}`}
                  >
                    {item.scores.snow} ({item.weather.surfaceLabel})
                  </td>
                ))}
              </tr>
              <tr>
                <th>Fresh Snow (24h / 72h)</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${
                      maxFresh24 > 0 && item.weather.snowfall24hIn === maxFresh24
                        ? "compare-winner"
                        : ""
                    }`}
                  >
                    {item.weather.snowfall24hIn.toFixed(1)}&quot; /{" "}
                    {item.weather.snowfall72hIn.toFixed(1)}&quot;
                  </td>
                ))}
              </tr>
              <tr>
                <th>Base Depth</th>
                {resorts.map((item) => (
                  <td key={item.resort.id} className="mono">
                    {item.weather.snowDepthIn}&quot;
                  </td>
                ))}
              </tr>
              <tr>
                <th>Weather Score</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.scores.weather === maxWeather ? "compare-winner" : ""}`}
                  >
                    {item.scores.weather} ({item.weather.weatherLabel})
                  </td>
                ))}
              </tr>
              <tr>
                <th>Summit / Base Temp</th>
                {resorts.map((item) => (
                  <td key={item.resort.id} className="mono">
                    {Math.round(item.weather.summitTempF)}°F /{" "}
                    {Math.round(item.weather.baseTempF)}°F
                  </td>
                ))}
              </tr>
              <tr>
                <th>Summit Gusts &amp; Hold Risk</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.weather.gustMph === minGust ? "compare-winner" : ""}`}
                  >
                    {Math.round(item.weather.gustMph)} mph ({item.weather.windHoldRisk})
                  </td>
                ))}
              </tr>
              <tr>
                <th>Traffic Score</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.scores.traffic === maxTraffic ? "compare-winner" : ""}`}
                  >
                    {item.scores.traffic} ({item.traffic.congestionLevel})
                  </td>
                ))}
              </tr>
              <tr>
                <th>Est. Drive &amp; Delay</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${
                      item.traffic.estimatedMinutes === minDrive ? "compare-winner" : ""
                    }`}
                  >
                    {formatDuration(item.traffic.estimatedMinutes)} (+
                    {item.traffic.delayMinutes}m · {item.traffic.distanceMiles} mi)
                  </td>
                ))}
              </tr>
              <tr>
                <th>Chain-Control Risk</th>
                {resorts.map((item) => (
                  <td key={item.resort.id}>{item.traffic.chainControlRisk}</td>
                ))}
              </tr>
              <tr>
                <th>Highway Corridor</th>
                {resorts.map((item) => (
                  <td key={item.resort.id}>{item.resort.highwayCorridor}</td>
                ))}
              </tr>
              <tr>
                <th>Total Runs</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.resort.runs === maxRuns ? "compare-winner" : ""}`}
                  >
                    {item.resort.runs} runs ({item.resort.lifts} lifts)
                  </td>
                ))}
              </tr>
              <tr>
                <th>Run Breakdown</th>
                {resorts.map((item) => {
                  const rb = item.resort.runBreakdown;
                  return (
                    <td key={item.resort.id}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <span className="run-count-chip">
                          <RunDifficultyIcon difficulty="beginner" size={9} /> {rb.beginner}
                        </span>
                        <span className="run-count-chip">
                          <RunDifficultyIcon difficulty="intermediate" size={9} /> {rb.intermediate}
                        </span>
                        <span className="run-count-chip">
                          <RunDifficultyIcon difficulty="advanced" size={9} /> {rb.advanced}
                        </span>
                        <span className="run-count-chip">
                          <RunDifficultyIcon difficulty="expert" size={9} /> {rb.expert}
                        </span>
                      </div>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th>Elevation &amp; Vertical</th>
                {resorts.map((item) => (
                  <td
                    key={item.resort.id}
                    className={`mono ${item.resort.verticalFt === maxVert ? "compare-winner" : ""}`}
                  >
                    {item.resort.summitElevationFt.toLocaleString()} ft (
                    {item.resort.verticalFt.toLocaleString()}&apos; vert)
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
