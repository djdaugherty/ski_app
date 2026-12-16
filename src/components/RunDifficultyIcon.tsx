"use client";

import { RunDifficulty } from "@/types/ski";

interface RunDifficultyIconProps {
  difficulty: RunDifficulty;
  size?: number;
}

export default function RunDifficultyIcon({
  difficulty,
  size = 11,
}: RunDifficultyIconProps) {
  if (difficulty === "beginner") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="6" cy="6" r="5" fill="var(--trail-green)" />
      </svg>
    );
  }

  if (difficulty === "intermediate") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect x="1.5" y="1.5" width="9" height="9" rx="1.4" fill="var(--trail-blue)" />
      </svg>
    );
  }

  if (difficulty === "advanced") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <polygon points="6,0.8 11.2,6 6,11.2 0.8,6" fill="var(--trail-black)" />
      </svg>
    );
  }

  // Double Black Diamond (Expert)
  return (
    <svg
      width={Math.round(size * 1.55)}
      height={size}
      viewBox="0 0 20 12"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <polygon points="5.5,1 10.2,6 5.5,11 0.8,6" fill="var(--trail-expert)" />
      <polygon points="14.5,1 19.2,6 14.5,11 9.8,6" fill="var(--trail-expert)" />
    </svg>
  );
}
