"use client";

import {
  AlertTriangle,
  Car,
  Check,
  CloudSnow,
  Plus,
  Ticket,
  Wind,
} from "lucide-react";
import { formatDuration } from "@/lib/scoring";
import { ResortEvaluation } from "@/types/ski";

interface ResortCardProps {
  evaluation: ResortEvaluation;
  rank: number;
  isWeekend: boolean;
  isSelected: boolean;
  isCompared: boolean;
  onSelect: () => void;
  onToggleCompare: () => void;
}

function scoreTierClass(score: number): string {
  if (score >= 78) return "tier-high";
  if (score >= 62) return "tier-mid";
  if (score >= 48) return "tier-warn";
  return "tier-low";
}

function barFillClass(score: number): string {
  if (score >= 78) return "fill-good";
  if (score >= 62) return "fill-mid";
  if (score >= 48) return "fill-warn";
  return "fill-low";
}

function verdictTagClass(tag: string): string {
  if (tag === "Top Pick" || tag === "Best Snow" || tag === "Strong Pick") {
    return "tag-good";
  }
  if (tag === "Wind Hold Watch" || tag === "Tough Conditions") {
    return "tag-alert";
  }
  if (tag === "Chain Watch") {
    return "tag-warn";
  }
  return "tag-cobalt";
}

export default function ResortCard({
  evaluation,
  rank,
  isWeekend,
  isSelected,
  isCompared,
  onSelect,
  onToggleCompare,
}: ResortCardProps) {
  const { resort, weather, traffic, scores, verdictTag } = evaluation;
  const ticketUsd = isWeekend ? resort.weekendTicketUsd : resort.weekdayTicketUsd;

  return (
    <article
      id={`resort-card-${resort.id}`}
      className={`resort-card ${isSelected ? "selected" : ""}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      aria-pressed={isSelected}
    >
      <div className="resort-card-top">
        <div className="resort-identity">
          <div className={`rank-badge ${rank === 1 ? "top-rank" : ""}`}>
            #{rank}
          </div>
          <div>
            <div className="resort-name-row">
              <h3 className="resort-name">{resort.name}</h3>
              <span className={`tag ${verdictTagClass(verdictTag)}`}>
                {verdictTag}
              </span>
              <span className="tag tag-neutral">{resort.pass}</span>
              <span
                className="tag tag-neutral mono"
                title={`Estimated adult 1-day ${isWeekend ? "weekend" : "weekday"} lift ticket`}
              >
                <Ticket size={11} />${ticketUsd}
              </span>
            </div>
            <div className="resort-submeta">
              <span>{resort.region}</span>
              <span>·</span>
              <span className="mono">
                {resort.baseElevationFt.toLocaleString()}–
                {resort.summitElevationFt.toLocaleString()} ft
              </span>
              <span>·</span>
              <span>{resort.highwayCorridor}</span>
            </div>
          </div>
        </div>

        <div className="resort-score-cluster">
          <button
            type="button"
            id={`compare-btn-${resort.id}`}
            className={`compare-toggle ${isCompared ? "active" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCompare();
            }}
            aria-label={
              isCompared
                ? `Remove ${resort.name} from comparison`
                : `Add ${resort.name} to comparison`
            }
          >
            {isCompared ? <Check size={12} /> : <Plus size={12} />}
            {isCompared ? "Comparing" : "Compare"}
          </button>

          <div className="score-pill">
            <span className={`score-number ${scoreTierClass(scores.total)}`}>
              {scores.total}
            </span>
            <span className="score-caption">Score</span>
          </div>
        </div>
      </div>

      <div className="metrics-strip">
        {/* Snow Quality Column */}
        <div className="metric-col">
          <div className="metric-head">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <CloudSnow size={12} /> Snow
            </span>
            <span className="metric-score-mini">{scores.snow}</span>
          </div>
          <div className="metric-primary">
            {weather.snowfall24hIn > 0
              ? `${weather.snowfall24hIn.toFixed(1)}" (24h)`
              : `${weather.snowDepthIn}" Base`}
          </div>
          <div className="metric-secondary">
            {weather.surfaceLabel}
            {weather.snowfall72hIn > 0 ? ` · ${weather.snowfall72hIn.toFixed(0)}" 72h` : ""}
          </div>
          <div className="score-bar-track">
            <div
              className={`score-bar-fill ${barFillClass(scores.snow)}`}
              style={{ width: `${scores.snow}%` }}
            />
          </div>
        </div>

        {/* Weather Column */}
        <div className="metric-col">
          <div className="metric-head">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Wind size={12} /> Weather
            </span>
            <span className="metric-score-mini">{scores.weather}</span>
          </div>
          <div className="metric-primary">
            {Math.round(weather.summitTempF)}°F · {Math.round(weather.gustMph)} mph
          </div>
          <div className="metric-secondary">
            {weather.windHoldRisk === "High" ? (
              <span style={{ color: "var(--status-alert)", fontWeight: 600 }}>
                High wind-hold risk
              </span>
            ) : weather.windHoldRisk === "Moderate" ? (
              <span style={{ color: "var(--status-warn)", fontWeight: 600 }}>
                Moderate wind risk
              </span>
            ) : (
              weather.weatherLabel
            )}
          </div>
          <div className="score-bar-track">
            <div
              className={`score-bar-fill ${barFillClass(scores.weather)}`}
              style={{ width: `${scores.weather}%` }}
            />
          </div>
        </div>

        {/* Traffic Column */}
        <div className="metric-col">
          <div className="metric-head">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Car size={12} /> Traffic
            </span>
            <span className="metric-score-mini">{scores.traffic}</span>
          </div>
          <div className="metric-primary">
            {formatDuration(traffic.estimatedMinutes)}{" "}
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color:
                  traffic.delayMinutes >= 25
                    ? "var(--status-alert)"
                    : traffic.delayMinutes >= 12
                    ? "var(--status-warn)"
                    : "var(--status-good)",
              }}
            >
              +{traffic.delayMinutes}m
            </span>
          </div>
          <div className="metric-secondary">
            {traffic.chainControlRisk !== "None" ? (
              <span
                style={{
                  color:
                    traffic.chainControlRisk === "Likely R2"
                      ? "var(--status-alert)"
                      : "var(--status-warn)",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                }}
              >
                <AlertTriangle size={11} /> {traffic.chainControlRisk}
              </span>
            ) : (
              `${traffic.congestionLevel} traffic · ${traffic.distanceMiles} mi`
            )}
          </div>
          <div className="score-bar-track">
            <div
              className={`score-bar-fill ${barFillClass(scores.traffic)}`}
              style={{ width: `${scores.traffic}%` }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
