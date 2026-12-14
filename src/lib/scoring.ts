import {
  ResortEvaluation,
  ResortScoreBreakdown,
  ResortTrafficSnapshot,
  ResortWeatherSnapshot,
  SkiResort,
  WeightProfile,
  WindHoldRisk,
} from "@/types/ski";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function scoreSnowQuality(
  resort: SkiResort,
  weather: ResortWeatherSnapshot
): { score: number; surfaceLabel: string; reasons: string[] } {
  const reasons: string[] = [];
  let score = 46; // Baseline groomed Sierra resort

  const fresh24 = weather.snowfall24hIn;
  const fresh72 = weather.snowfall72hIn;
  const incoming24 = weather.forecastNext24hIn;
  const depth = weather.snowDepthIn;
  const midTemp = (weather.summitTempF + weather.baseTempF) / 2;

  // 1. Fresh snow accumulation (up to +38 pts)
  const freshPoints = Math.min(28, fresh24 * 2.5) + Math.min(12, fresh72 * 0.65);
  score += freshPoints;

  // Incoming storm bonus for target day
  if (incoming24 >= 2) {
    score += Math.min(8, incoming24 * 0.9);
  }

  // 2. Base depth support (up to +14 pts)
  if (depth >= 70) {
    score += 14;
    reasons.push(`Deep ${Math.round(depth)}" settled base`);
  } else if (depth >= 36) {
    score += 10;
    reasons.push(`Solid ${Math.round(depth)}" base coverage`);
  } else if (depth >= 18) {
    score += 5;
    reasons.push(`Moderate ${Math.round(depth)}" base`);
  } else if (depth > 0) {
    score -= 4;
    reasons.push(`Thin natural base (${Math.round(depth)}") — groomers & snowmaking key`);
  } else {
    score -= 10;
    reasons.push("Minimal natural snowpack — relying on man-made coverage");
  }

  // 3. Snow density / Sierra Cement vs cold powder (temperature & freezing level)
  const freezingBuffer = resort.baseElevationFt - weather.freezingLevelFt;
  let surfaceLabel = "Packed Powder";

  if (weather.isRainingAtBase) {
    score -= 26;
    surfaceLabel = "Wet / Rain-Snow Mix";
    reasons.push(
      `Freezing level (${weather.freezingLevelFt.toLocaleString()} ft) is above base — rain risk on lower runs`
    );
  } else if (fresh24 >= 6 && weather.summitTempF <= 25) {
    score += 10;
    surfaceLabel = "Cold Fresh Powder";
    reasons.push(
      `${fresh24.toFixed(1)}" fresh snow at ${Math.round(weather.summitTempF)}°F summit (light, dry density)`
    );
  } else if (fresh24 >= 4 && weather.summitTempF <= 31) {
    score += 5;
    surfaceLabel = "Fresh Sierra Powder";
    reasons.push(`${fresh24.toFixed(1)}" new snow in 24h (${Math.round(weather.summitTempF)}°F summit)`);
  } else if (fresh24 >= 3 && weather.summitTempF > 31) {
    score -= 4;
    surfaceLabel = "Dense Sierra Snow";
    reasons.push(
      `${fresh24.toFixed(1)}" new snow, but warmer temps (${Math.round(weather.summitTempF)}°F) make heavier snow`
    );
  } else if (fresh72 >= 8 && weather.summitTempF <= 30) {
    score += 4;
    surfaceLabel = "Cold Packed Powder";
    reasons.push(`${fresh72.toFixed(1)}" over 72h preserved by sub-freezing temps`);
  } else if (midTemp > 38) {
    score -= 8;
    surfaceLabel = "Spring Corn / Soft";
    reasons.push(`Mild ${Math.round(midTemp)}°F mid-mountain — expect soft afternoon snow`);
  } else if (fresh72 < 1 && weather.summitTempF <= 28) {
    surfaceLabel = "Crisp Groomed / Firm";
    reasons.push("Dry stretch — firm morning corduroy, best on groomed runs");
  } else {
    surfaceLabel = "Packed Powder";
    if (fresh24 >= 1) {
      reasons.push(`${fresh24.toFixed(1)}" refresher over the last 24h`);
    } else if (incoming24 >= 2) {
      reasons.push(`${incoming24.toFixed(1)}" snow expected during ski hours`);
    } else {
      reasons.push("Consistent packed powder across groomed terrain");
    }
  }

  // Bonus for high elevation keeping snow quality superior
  if (freezingBuffer > 500 && !weather.isRainingAtBase) {
    score += 4;
  }

  return {
    score: clamp(score, 12, 99),
    surfaceLabel,
    reasons: reasons.slice(0, 3),
  };
}

export function scoreWeatherConditions(
  resort: SkiResort,
  weather: ResortWeatherSnapshot
): { score: number; windHoldRisk: WindHoldRisk; reasons: string[] } {
  const reasons: string[] = [];
  let score = 88;

  // Effective ridge wind adjusted by resort's terrain exposure
  const effectiveGust = weather.gustMph * resort.windExposure;
  let windHoldRisk: WindHoldRisk = "Low";

  if (effectiveGust >= 52) {
    windHoldRisk = "High";
    score -= 38;
    reasons.push(
      `High wind-hold risk (${Math.round(weather.gustMph)} mph gusts on exposed ridges)`
    );
  } else if (effectiveGust >= 35) {
    windHoldRisk = "Moderate";
    score -= 18;
    reasons.push(
      `Breezy ridge gusts (${Math.round(weather.gustMph)} mph) — upper lifts could slow`
    );
  } else if (weather.gustMph <= 18) {
    score += 6;
    reasons.push(`Calm summit winds (${Math.round(weather.gustMph)} mph gusts)`);
  } else {
    reasons.push(`Manageable summit gusts (${Math.round(weather.gustMph)} mph)`);
  }

  // Temperature comfort at summit
  const temp = weather.summitTempF;
  if (temp >= 18 && temp <= 32) {
    score += 5;
    reasons.push(`Ideal ${Math.round(temp)}°F summit temperature`);
  } else if (temp < 10) {
    score -= 14;
    reasons.push(`Bitter cold (${Math.round(temp)}°F, feels like ${Math.round(weather.feelsLikeF)}°F)`);
  } else if (temp > 42) {
    score -= 12;
    reasons.push(`Warm ${Math.round(temp)}°F summit temp accelerates slush`);
  }

  // Visibility & precipitation
  if (weather.isRainingAtBase) {
    score -= 22;
    reasons.push("Mixed rain/snow near base lowers visibility and comfort");
  } else if (weather.cloudCoverPct <= 25 && weather.precipProbPct <= 20) {
    score += 6;
    reasons.push("Bluebird visibility & clear skies");
  } else if (weather.cloudCoverPct >= 85 && weather.precipProbPct >= 65) {
    score -= 10;
    reasons.push("Active storm clouds — expect flat light on open bowls");
  } else {
    reasons.push(`${weather.weatherLabel} (${Math.round(weather.cloudCoverPct)}% cloud cover)`);
  }

  return {
    score: clamp(score, 10, 99),
    windHoldRisk,
    reasons: reasons.slice(0, 3),
  };
}

export function scoreTrafficAndDrive(
  resort: SkiResort,
  traffic: ResortTrafficSnapshot
): { score: number; reasons: string[] } {
  const reasons: string[] = [];

  // Drive duration curve tailored to CA ski trips:
  // <= 45m => ~95, 120m => ~82, 180m => ~71, 225m => ~63, 300m => ~49, 420m+ => ~28
  let durationScore = 100 - Math.max(0, traffic.estimatedMinutes - 25) * 0.185;

  // Extra penalty for traffic delay minutes (sitting in gridlock feels worse than moving miles)
  const delayPenalty = Math.min(24, traffic.delayMinutes * 0.42);
  durationScore -= delayPenalty;

  // Chain control penalty
  if (traffic.chainControlRisk === "Likely R2") {
    durationScore -= 14;
    reasons.push(`Likely R2 chain controls on ${resort.highwayCorridor}`);
  } else if (traffic.chainControlRisk === "Possible R1") {
    durationScore -= 6;
    reasons.push(`Watch for R1 chain advisories over ${resort.passElevationFt.toLocaleString()} ft pass`);
  } else {
    reasons.push(`Clear highway conditions expected on ${resort.highwayCorridor}`);
  }

  if (traffic.delayMinutes <= 10) {
    reasons.push(`Smooth flow (+${traffic.delayMinutes} min traffic)`);
  } else if (traffic.delayMinutes <= 30) {
    reasons.push(`Moderate corridor slowdown (+${traffic.delayMinutes} min delay)`);
  } else {
    reasons.push(`Heavy ski traffic (+${traffic.delayMinutes} min delay expected)`);
  }

  reasons.push(`${traffic.distanceMiles} mi total drive`);

  return {
    score: clamp(durationScore, 8, 99),
    reasons: reasons.slice(0, 3),
  };
}

export function computeWeightedTotal(
  breakdown: Omit<ResortScoreBreakdown, "total">,
  weights: WeightProfile
): number {
  const sum = weights.snow + weights.weather + weights.traffic;
  if (sum <= 0) {
    return Math.round((breakdown.snow + breakdown.weather + breakdown.traffic) / 3);
  }
  const weighted =
    (breakdown.snow * weights.snow +
      breakdown.weather * weights.weather +
      breakdown.traffic * weights.traffic) /
    sum;
  return clamp(weighted, 1, 99);
}

export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function evaluateResorts(
  items: Array<{
    resort: SkiResort;
    weather: ResortWeatherSnapshot;
    traffic: ResortTrafficSnapshot;
  }>,
  weights: WeightProfile
): ResortEvaluation[] {
  const evaluated = items.map(({ resort, weather, traffic }) => {
    const snowResult = scoreSnowQuality(resort, weather);
    const weatherResult = scoreWeatherConditions(resort, weather);
    const trafficResult = scoreTrafficAndDrive(resort, traffic);

    const enrichedWeather: ResortWeatherSnapshot = {
      ...weather,
      surfaceLabel: snowResult.surfaceLabel,
      windHoldRisk: weatherResult.windHoldRisk,
    };

    const total = computeWeightedTotal(
      {
        snow: snowResult.score,
        weather: weatherResult.score,
        traffic: trafficResult.score,
      },
      weights
    );

    const snowSnippet =
      enrichedWeather.snowfall24hIn >= 1
        ? `${enrichedWeather.snowfall24hIn.toFixed(1)}" in 24h`
        : `${enrichedWeather.surfaceLabel.toLowerCase()}`;

    const headlineSummary = `${snowSnippet} · ${Math.round(
      enrichedWeather.summitTempF
    )}°F summit (${Math.round(enrichedWeather.gustMph)} mph gusts) · ${formatDuration(
      traffic.estimatedMinutes
    )} drive`;

    return {
      resort,
      weather: enrichedWeather,
      traffic,
      scores: {
        total,
        snow: snowResult.score,
        weather: weatherResult.score,
        traffic: trafficResult.score,
      },
      snowReasons: snowResult.reasons,
      weatherReasons: weatherResult.reasons,
      trafficReasons: trafficResult.reasons,
      verdictTag: "",
      headlineSummary,
    };
  });

  evaluated.sort((a, b) => b.scores.total - a.scores.total);

  // Assign crisp contextual tags
  const bestSnowId = [...evaluated].sort((a, b) => b.scores.snow - a.scores.snow)[0]?.resort.id;
  const bestWeatherId = [...evaluated].sort(
    (a, b) => b.scores.weather - a.scores.weather
  )[0]?.resort.id;
  const fastestDriveId = [...evaluated].sort(
    (a, b) => a.traffic.estimatedMinutes - b.traffic.estimatedMinutes
  )[0]?.resort.id;

  return evaluated.map((item, idx) => {
    let verdictTag = "Solid Option";
    if (idx === 0) {
      verdictTag = "Top Pick";
    } else if (item.weather.windHoldRisk === "High") {
      verdictTag = "Wind Hold Watch";
    } else if (item.traffic.chainControlRisk === "Likely R2") {
      verdictTag = "Chain Watch";
    } else if (item.resort.id === bestSnowId) {
      verdictTag = "Best Snow";
    } else if (item.resort.id === fastestDriveId) {
      verdictTag = "Fastest Drive";
    } else if (item.resort.id === bestWeatherId) {
      verdictTag = "Best Weather";
    } else if (item.scores.total >= 78) {
      verdictTag = "Strong Pick";
    } else if (item.scores.total < 55) {
      verdictTag = "Tough Conditions";
    }

    return {
      ...item,
      verdictTag,
    };
  });
}
