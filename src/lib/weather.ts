import { CALIFORNIA_RESORTS } from "@/data/resorts";
import {
  DailySnowSummary,
  DayOption,
  HourlyForecastPoint,
  ResortWeatherSnapshot,
  SkiResort,
} from "@/types/ski";

interface OpenMeteoHourly {
  time: string[];
  temperature_2m: Array<number | null>;
  apparent_temperature: Array<number | null>;
  precipitation_probability: Array<number | null>;
  snowfall: Array<number | null>;
  snow_depth: Array<number | null>;
  weather_code: Array<number | null>;
  cloud_cover: Array<number | null>;
  wind_speed_10m: Array<number | null>;
  wind_gusts_10m: Array<number | null>;
  freezing_level_height: Array<number | null>;
}

interface OpenMeteoResortResponse {
  latitude: number;
  longitude: number;
  elevation: number;
  hourly: OpenMeteoHourly;
}

interface CacheEntry {
  expiresAt: number;
  data: OpenMeteoResortResponse[];
}

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
let weatherCache: CacheEntry | null = null;

export function decodeWmoCode(code: number): string {
  if (code === 0) return "Clear & Bluebird";
  if (code === 1) return "Mostly Sunny";
  if (code === 2) return "Partly Cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Mountain Fog";
  if (code >= 51 && code <= 57) return "Light Drizzle / Mist";
  if (code >= 61 && code <= 65) return "Rain";
  if (code >= 66 && code <= 67) return "Freezing Rain";
  if (code === 71) return "Light Snow";
  if (code === 73) return "Moderate Snow";
  if (code === 75) return "Heavy Snow";
  if (code === 77) return "Snow Grains";
  if (code >= 80 && code <= 82) return "Rain Showers";
  if (code === 85) return "Light Snow Showers";
  if (code === 86) return "Heavy Snow Showers";
  if (code >= 95) return "Thunderstorm";
  return "Variable Mountain Sky";
}

function getPacificDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  isoDate: string;
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? 2026);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? 1);
  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    year,
    month,
    day,
    weekday: map[weekdayStr] ?? 1,
    isoDate: `${year}-${pad(month)}-${pad(day)}`,
  };
}

export function resolveTargetDate(dayOption: DayOption): {
  targetIsoDate: string;
  targetDateLabel: string;
  isWeekend: boolean;
} {
  const now = new Date();
  const ptNow = getPacificDateParts(now);

  let offsetDays = 0;
  if (dayOption === "tomorrow") {
    offsetDays = 1;
  } else if (dayOption === "weekend") {
    // If today is Saturday (6) or Sunday (0), keep today; otherwise jump to Saturday
    if (ptNow.weekday === 6 || ptNow.weekday === 0) {
      offsetDays = 0;
    } else {
      offsetDays = 6 - ptNow.weekday;
    }
  }

  const targetDate = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  const ptTarget = getPacificDateParts(targetDate);
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(targetDate);

  return {
    targetIsoDate: ptTarget.isoDate,
    targetDateLabel: label,
    isWeekend: ptTarget.weekday === 0 || ptTarget.weekday === 6,
  };
}

function formatHourShort(isoTimestamp: string): string {
  const hourStr = isoTimestamp.slice(11, 13);
  const hour = Number(hourStr);
  if (hour === 0) return "12a";
  if (hour === 12) return "12p";
  return hour > 12 ? `${hour - 12}p` : `${hour}a`;
}

function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}

function buildFallbackSnapshot(
  resort: SkiResort,
  targetDateLabel: string
): ResortWeatherSnapshot {
  const elevBonus = Math.max(0, (resort.summitElevationFt - 7500) / 1000);
  const summitTempF = Math.round(28 - elevBonus * 3.2);
  const baseTempF = Math.round(
    summitTempF + ((resort.summitElevationFt - resort.baseElevationFt) / 1000) * 3.5
  );

  return {
    targetDateLabel,
    summitTempF,
    baseTempF,
    feelsLikeF: summitTempF - 6,
    windMph: 12,
    gustMph: 20,
    snowfall24hIn: Number((2 + elevBonus * 1.1).toFixed(1)),
    snowfall72hIn: Number((6 + elevBonus * 2.4).toFixed(1)),
    forecastNext24hIn: Number((1.5 + elevBonus * 0.6).toFixed(1)),
    forecastNext72hIn: Number((4 + elevBonus * 1.5).toFixed(1)),
    snowDepthIn: Math.round(38 + elevBonus * 12),
    freezingLevelFt: 6100,
    cloudCoverPct: 35,
    precipProbPct: 25,
    weatherCode: 2,
    weatherLabel: "Partly Cloudy",
    surfaceLabel: "Packed Powder",
    windHoldRisk: "Low",
    isRainingAtBase: false,
    hourly: Array.from({ length: 12 }, (_, idx) => {
      const hr = 7 + idx;
      return {
        time: `T${String(hr).padStart(2, "0")}:00`,
        hourLabel: hr === 12 ? "12p" : hr > 12 ? `${hr - 12}p` : `${hr}a`,
        tempF: Math.round(summitTempF + Math.sin((idx / 11) * Math.PI) * 5),
        windMph: 11 + (idx % 4),
        gustMph: 18 + (idx % 5),
        snowfallIn: idx % 4 === 0 ? 0.2 : 0,
        precipProb: 20,
        cloudCover: 35,
        weatherCode: 2,
      };
    }),
    daily: [
      {
        dateLabel: targetDateLabel,
        snowfallIn: 2.0,
        highTempF: summitTempF + 4,
        lowTempF: summitTempF - 6,
        maxGustMph: 22,
        weatherLabel: "Partly Cloudy",
      },
    ],
    dataSource: "fallback",
  };
}

function parseResortWeather(
  resort: SkiResort,
  raw: OpenMeteoResortResponse,
  targetIsoDate: string,
  targetDateLabel: string
): ResortWeatherSnapshot {
  const h = raw.hourly;
  const times = h.time;

  // Locate target ski day morning (08:00 local)
  let morningIdx = times.findIndex((t) => t === `${targetIsoDate}T08:00`);
  if (morningIdx === -1) {
    morningIdx = Math.max(24, Math.min(times.length - 12, 72 + 8));
  }

  // Ski window: 08:00 to 16:00 (9 hourly slots)
  const skiStart = morningIdx;
  const skiEnd = Math.min(times.length - 1, morningIdx + 8);

  const sliceNum = (arr: Array<number | null>, start: number, end: number): number[] => {
    const out: number[] = [];
    for (let i = Math.max(0, start); i <= Math.min(arr.length - 1, end); i++) {
      const v = arr[i];
      if (typeof v === "number" && !Number.isNaN(v)) out.push(v);
    }
    return out;
  };

  const skiTemps = sliceNum(h.temperature_2m, skiStart, skiEnd);
  const skiFeels = sliceNum(h.apparent_temperature, skiStart, skiEnd);
  const skiWind = sliceNum(h.wind_speed_10m, skiStart, skiEnd);
  const skiGusts = sliceNum(h.wind_gusts_10m, skiStart, skiEnd);
  const skiClouds = sliceNum(h.cloud_cover, skiStart, skiEnd);
  const skiPrecipProb = sliceNum(h.precipitation_probability, skiStart, skiEnd);
  const skiFreezing = sliceNum(h.freezing_level_height, skiStart, skiEnd);
  const skiCodes = sliceNum(h.weather_code, skiStart, skiEnd);

  const summitTempF = avg(skiTemps);
  // Environmental lapse rate: ~3.5°F warmer per 1,000 ft drop from summit to base
  const verticalThousands = (resort.summitElevationFt - resort.baseElevationFt) / 1000;
  const baseTempF = summitTempF + verticalThousands * 3.5;
  const feelsLikeF = avg(skiFeels);
  const windMph = avg(skiWind);
  const gustMph = skiGusts.length > 0 ? Math.max(...skiGusts) : 0;
  const cloudCoverPct = avg(skiClouds);
  const precipProbPct = skiPrecipProb.length > 0 ? Math.max(...skiPrecipProb) : 0;
  const freezingLevelFt = Math.round(avg(skiFreezing) || 6500);

  // Snowfall accumulations leading into ski morning (past 24h & 72h before 08:00 target)
  const snowfall24hIn = Number(
    sum(sliceNum(h.snowfall, skiStart - 24, skiStart - 1)).toFixed(1)
  );
  const snowfall72hIn = Number(
    sum(sliceNum(h.snowfall, skiStart - 72, skiStart - 1)).toFixed(1)
  );
  // Forecast snowfall during & after ski day
  const forecastNext24hIn = Number(
    sum(sliceNum(h.snowfall, skiStart, skiStart + 23)).toFixed(1)
  );
  const forecastNext72hIn = Number(
    sum(sliceNum(h.snowfall, skiStart, skiStart + 71)).toFixed(1)
  );

  // Open-Meteo snow_depth is in feet when precipitation_unit=inch -> convert to inches
  const depthValues = sliceNum(h.snow_depth, Math.max(0, skiStart - 3), skiStart + 2);
  const snowDepthFt = depthValues.length > 0 ? Math.max(...depthValues) : 0;
  const snowDepthIn = Math.round(snowDepthFt * 12);

  // Dominant midday weather code (prefer worst/most active code during ski hours)
  const weatherCode =
    skiCodes.length > 0 ? Math.max(...skiCodes) : 0;
  const weatherLabel = decodeWmoCode(weatherCode);

  const isRainCode =
    (weatherCode >= 51 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82);
  const isRainingAtBase =
    (isRainCode && baseTempF > 33) ||
    (precipProbPct >= 55 &&
      freezingLevelFt > resort.baseElevationFt + 450 &&
      baseTempF > 35 &&
      forecastNext24hIn < 1.5);

  // Hourly timeline for target day: 6 AM to 6 PM (13 points)
  const hourlyStart = Math.max(0, skiStart - 2);
  const hourlyEnd = Math.min(times.length - 1, skiStart + 10);
  const hourly: HourlyForecastPoint[] = [];
  for (let i = hourlyStart; i <= hourlyEnd; i++) {
    hourly.push({
      time: times[i],
      hourLabel: formatHourShort(times[i]),
      tempF: Math.round(h.temperature_2m[i] ?? summitTempF),
      windMph: Math.round(h.wind_speed_10m[i] ?? windMph),
      gustMph: Math.round(h.wind_gusts_10m[i] ?? gustMph),
      snowfallIn: Number((h.snowfall[i] ?? 0).toFixed(2)),
      precipProb: Math.round(h.precipitation_probability[i] ?? 0),
      cloudCover: Math.round(h.cloud_cover[i] ?? 0),
      weatherCode: h.weather_code[i] ?? 0,
    });
  }

  // Daily 5-day snow & temperature summary centered from yesterday through +3 days
  const byDate = new Map<
    string,
    { snow: number; temps: number[]; gusts: number[]; codes: number[] }
  >();
  for (let i = 0; i < times.length; i++) {
    const dateKey = times[i].slice(0, 10);
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, { snow: 0, temps: [], gusts: [], codes: [] });
    }
    const bucket = byDate.get(dateKey)!;
    bucket.snow += h.snowfall[i] ?? 0;
    if (typeof h.temperature_2m[i] === "number") bucket.temps.push(h.temperature_2m[i]!);
    if (typeof h.wind_gusts_10m[i] === "number") bucket.gusts.push(h.wind_gusts_10m[i]!);
    if (typeof h.weather_code[i] === "number") bucket.codes.push(h.weather_code[i]!);
  }

  const sortedDates = Array.from(byDate.keys()).sort();
  const targetDateIdx = Math.max(0, sortedDates.indexOf(targetIsoDate));
  const dailySlice = sortedDates.slice(
    Math.max(0, targetDateIdx - 1),
    Math.min(sortedDates.length, targetDateIdx + 4)
  );

  const daily: DailySnowSummary[] = dailySlice.map((dKey) => {
    const b = byDate.get(dKey)!;
    const dominantCode = b.codes.length > 0 ? Math.max(...b.codes) : 0;
    return {
      dateLabel: formatDateShort(dKey),
      snowfallIn: Number(b.snow.toFixed(1)),
      highTempF: b.temps.length ? Math.round(Math.max(...b.temps)) : Math.round(summitTempF),
      lowTempF: b.temps.length ? Math.round(Math.min(...b.temps)) : Math.round(summitTempF - 8),
      maxGustMph: b.gusts.length ? Math.round(Math.max(...b.gusts)) : Math.round(gustMph),
      weatherLabel: decodeWmoCode(dominantCode),
    };
  });

  return {
    targetDateLabel,
    summitTempF: Number(summitTempF.toFixed(1)),
    baseTempF: Number(baseTempF.toFixed(1)),
    feelsLikeF: Number(feelsLikeF.toFixed(1)),
    windMph: Number(windMph.toFixed(1)),
    gustMph: Number(gustMph.toFixed(1)),
    snowfall24hIn,
    snowfall72hIn,
    forecastNext24hIn,
    forecastNext72hIn,
    snowDepthIn,
    freezingLevelFt,
    cloudCoverPct: Math.round(cloudCoverPct),
    precipProbPct: Math.round(precipProbPct),
    weatherCode,
    weatherLabel,
    surfaceLabel: "Packed Powder",
    windHoldRisk: "Low",
    isRainingAtBase,
    hourly,
    daily,
    dataSource: "open-meteo",
  };
}

export async function fetchAllResortWeather(dayOption: DayOption): Promise<{
  targetDateLabel: string;
  isWeekend: boolean;
  weatherByResortId: Map<string, ResortWeatherSnapshot>;
}> {
  const { targetIsoDate, targetDateLabel, isWeekend } = resolveTargetDate(dayOption);
  const weatherByResortId = new Map<string, ResortWeatherSnapshot>();

  const now = Date.now();
  let rawList: OpenMeteoResortResponse[] | null = null;

  if (weatherCache && weatherCache.expiresAt > now) {
    rawList = weatherCache.data;
  } else {
    try {
      const lats = CALIFORNIA_RESORTS.map((r) => r.lat).join(",");
      const lons = CALIFORNIA_RESORTS.map((r) => r.lon).join(",");
      // Request forecast at each resort's real summit elevation (meters)
      const elevs = CALIFORNIA_RESORTS.map((r) =>
        Math.round(r.summitElevationFt * 0.3048)
      ).join(",");

      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", lats);
      url.searchParams.set("longitude", lons);
      url.searchParams.set("elevation", elevs);
      url.searchParams.set(
        "hourly",
        [
          "temperature_2m",
          "apparent_temperature",
          "precipitation_probability",
          "snowfall",
          "snow_depth",
          "weather_code",
          "cloud_cover",
          "wind_speed_10m",
          "wind_gusts_10m",
          "freezing_level_height",
        ].join(",")
      );
      url.searchParams.set("temperature_unit", "fahrenheit");
      url.searchParams.set("wind_speed_unit", "mph");
      url.searchParams.set("precipitation_unit", "inch");
      url.searchParams.set("timezone", "America/Los_Angeles");
      url.searchParams.set("past_days", "3");
      url.searchParams.set("forecast_days", "7");

      const res = await fetch(url.toString(), {
        signal: AbortSignal.timeout(9000),
        next: { revalidate: 600 },
      });

      if (res.ok) {
        const json = await res.json();
        const normalized: OpenMeteoResortResponse[] = Array.isArray(json) ? json : [json];
        if (normalized.length === CALIFORNIA_RESORTS.length) {
          rawList = normalized;
          weatherCache = {
            expiresAt: now + WEATHER_CACHE_TTL_MS,
            data: normalized,
          };
        }
      }
    } catch {
      rawList = null;
    }
  }

  CALIFORNIA_RESORTS.forEach((resort, index) => {
    if (rawList && rawList[index]) {
      weatherByResortId.set(
        resort.id,
        parseResortWeather(resort, rawList[index], targetIsoDate, targetDateLabel)
      );
    } else {
      weatherByResortId.set(resort.id, buildFallbackSnapshot(resort, targetDateLabel));
    }
  });

  return { targetDateLabel, isWeekend, weatherByResortId };
}
