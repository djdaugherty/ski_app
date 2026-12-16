"use client";

import { RunDifficulty, SkiResort } from "@/types/ski";

interface TrailMapGraphicProps {
  resort: SkiResort;
  activeDifficulty?: RunDifficulty | "all";
  hoveredRun?: string | null;
  onHoverRun?: (runName: string | null) => void;
  compact?: boolean;
}

function difficultyStroke(difficulty: RunDifficulty): string {
  switch (difficulty) {
    case "beginner":
      return "var(--trail-green)";
    case "intermediate":
      return "var(--trail-blue)";
    case "advanced":
      return "var(--trail-black)";
    case "expert":
      return "var(--trail-expert)";
  }
}

export default function TrailMapGraphic({
  resort,
  activeDifficulty = "all",
  hoveredRun = null,
  onHoverRun,
  compact = false,
}: TrailMapGraphicProps) {
  const width = 620;
  const height = compact ? 235 : 330;
  const baseY = height - 34;
  const baseX = width * 0.5;

  // Build mountain ridge silhouette polygon from resort's named zones
  const peakPoints = resort.zones.map((z) => ({
    zone: z,
    x: (z.xPct / 100) * width,
    y: (z.yPct / 100) * height + (compact ? 14 : 24),
  }));

  const ridgePath = [
    `M 0,${height}`,
    `L 0,${height * 0.58}`,
    ...peakPoints.map((p, idx) => {
      const prevX = idx === 0 ? 0 : peakPoints[idx - 1].x;
      const prevY = idx === 0 ? height * 0.58 : peakPoints[idx - 1].y;
      const saddleX = (prevX + p.x) / 2;
      const saddleY = Math.max(prevY, p.y) + (compact ? 22 : 34);
      return `Q ${saddleX.toFixed(1)},${saddleY.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }),
    `Q ${((peakPoints[peakPoints.length - 1]?.x ?? width * 0.8) + width) / 2},${
      height * 0.52
    } ${width},${height * 0.62}`,
    `L ${width},${height} Z`,
  ].join(" ");

  const midElevFt = Math.round(
    (resort.summitElevationFt + resort.baseElevationFt) / 2
  );

  return (
    <div className="trail-map-frame">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="trail-map-svg"
        role="img"
        aria-label={`Interactive schematic trail map of ${resort.name}`}
      >
        <defs>
          <linearGradient id={`sky-${resort.id}-${compact ? "c" : "f"}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--trail-sky-top)" />
            <stop offset="100%" stopColor="var(--trail-sky-bottom)" />
          </linearGradient>
          <linearGradient id={`mtn-${resort.id}-${compact ? "c" : "f"}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--trail-mtn-top)" />
            <stop offset="100%" stopColor="var(--trail-mtn-bottom)" />
          </linearGradient>
        </defs>

        {/* Alpine Sky Backdrop */}
        <rect
          x="0"
          y="0"
          width={width}
          height={height}
          fill={`url(#sky-${resort.id}-${compact ? "c" : "f"})`}
        />

        {/* Subtle Elevation Contour Guides */}
        {[
          { y: height * 0.22, label: `${resort.summitElevationFt.toLocaleString()}'` },
          { y: height * 0.54, label: `${midElevFt.toLocaleString()}'` },
          { y: baseY, label: `${resort.baseElevationFt.toLocaleString()}'` },
        ].map((line) => (
          <g key={line.label}>
            <line
              x1="48"
              y1={line.y}
              x2={width - 14}
              y2={line.y}
              stroke="var(--trail-contour)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
            <text
              x="8"
              y={line.y + 3}
              fontSize="9.5"
              fontFamily="var(--font-mono)"
              fill="var(--ink-muted)"
            >
              {line.label}
            </text>
          </g>
        ))}

        {/* Mountain Ridge Silhouette */}
        <path
          d={ridgePath}
          fill={`url(#mtn-${resort.id}-${compact ? "c" : "f"})`}
          stroke="var(--trail-ridge-stroke)"
          strokeWidth="1.6"
        />

        {/* Chairlift Lines (Base -> Each Zone Peak) */}
        {peakPoints.map((p) => (
          <g key={`lift-${p.zone.name}`}>
            <line
              x1={baseX}
              y1={baseY}
              x2={p.x}
              y2={p.y + 4}
              stroke="var(--trail-lift)"
              strokeWidth="1.4"
              strokeDasharray="4 4"
              opacity="0.7"
            />
          </g>
        ))}

        {/* Signature Ski Runs descending from each peak */}
        {peakPoints.map((p, zoneIdx) => {
          const runs = p.zone.signatureRuns;
          return runs.map((run, runIdx) => {
            const spread = (runIdx - (runs.length - 1) / 2) * (compact ? 26 : 36);
            const ctrl1X = p.x + spread * 1.15;
            const ctrl1Y = p.y + (baseY - p.y) * 0.36;
            const ctrl2X = (p.x + baseX) / 2 + spread * 0.85;
            const ctrl2Y = p.y + (baseY - p.y) * 0.72;
            const endX = baseX + (zoneIdx - 1) * 44 + spread * 0.35;

            const isHighlighted =
              activeDifficulty === "all" || activeDifficulty === run.difficulty;
            const isHovered = hoveredRun === run.name;
            const showLabel =
              !compact && (isHovered || (activeDifficulty !== "all" && isHighlighted));
            const stroke = difficultyStroke(run.difficulty);

            const pathD = `M ${p.x.toFixed(1)},${(p.y + 4).toFixed(1)} C ${ctrl1X.toFixed(
              1
            )},${ctrl1Y.toFixed(1)} ${ctrl2X.toFixed(1)},${ctrl2Y.toFixed(
              1
            )} ${endX.toFixed(1)},${baseY.toFixed(1)}`;

            // Stagger label position along the cubic bezier so same-difficulty runs never collide
            const t = Math.min(0.72, 0.34 + (runIdx % 3) * 0.16);
            const mt = 1 - t;
            const labelX =
              mt ** 3 * p.x +
              3 * mt ** 2 * t * ctrl1X +
              3 * mt * t ** 2 * ctrl2X +
              t ** 3 * endX;
            const labelY =
              mt ** 3 * (p.y + 4) +
              3 * mt ** 2 * t * ctrl1Y +
              3 * mt * t ** 2 * ctrl2Y +
              t ** 3 * baseY;

            return (
              <g
                key={`${p.zone.name}-${run.name}`}
                onMouseEnter={() => onHoverRun?.(run.name)}
                onMouseLeave={() => onHoverRun?.(null)}
                style={{ cursor: onHoverRun ? "pointer" : "default" }}
              >
                {/* Invisible wider hit target for effortless hovering */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="12"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isHovered ? 4 : isHighlighted ? 2.5 : 1.3}
                  strokeDasharray={run.difficulty === "expert" ? "6 3" : undefined}
                  strokeLinecap="round"
                  opacity={
                    hoveredRun
                      ? isHovered
                        ? 1
                        : 0.22
                      : isHighlighted
                      ? 0.9
                      : 0.16
                  }
                />
                {showLabel && (
                  <g style={{ pointerEvents: "none" }}>
                    <rect
                      x={labelX - (run.name.length * 3.2 + 8)}
                      y={labelY - 10}
                      width={run.name.length * 6.4 + 16}
                      height={18}
                      rx={9}
                      fill="var(--bg-surface)"
                      stroke={stroke}
                      strokeWidth="1.2"
                    />
                    <text
                      x={labelX}
                      y={labelY + 2.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="var(--ink-primary)"
                    >
                      {run.name}
                    </text>
                  </g>
                )}
              </g>
            );
          });
        })}

        {/* Zone Peak Markers */}
        {peakPoints.map((p) => (
          <g key={`peak-${p.zone.name}`}>
            <polygon
              points={`${p.x},${p.y - 6} ${p.x + 5.5},${p.y + 4} ${p.x - 5.5},${p.y + 4}`}
              fill="var(--accent-cobalt)"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={p.x}
              y={p.y - 11}
              textAnchor="middle"
              fontSize={compact ? "9.5" : "10.5"}
              fontWeight="700"
              fill="var(--map-label)"
              stroke="var(--trail-sky-top)"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {p.zone.name}
            </text>
            {!compact && (
              <text
                x={p.x}
                y={p.y - 23}
                textAnchor="middle"
                fontSize="9"
                fontFamily="var(--font-mono)"
                fontWeight="600"
                fill="var(--accent-cobalt)"
              >
                {p.zone.elevationFt.toLocaleString()} ft
              </text>
            )}
          </g>
        ))}

        {/* Base Area Lodge Marker */}
        <g>
          <rect
            x={baseX - 66}
            y={baseY - 4}
            width="132"
            height="22"
            rx="11"
            fill="var(--bg-score-box)"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
          <text
            x={baseX}
            y={baseY + 10}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--ink-score-box)"
          >
            BASE · {resort.baseElevationFt.toLocaleString()} FT
          </text>
        </g>
      </svg>
    </div>
  );
}
