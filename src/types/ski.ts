export type ResortRegion =
  | "North Tahoe"
  | "South Tahoe"
  | "Eastern Sierra"
  | "Central Sierra"
  | "Northern CA"
  | "Southern CA";

export type PassType = "Ikon" | "Epic" | "Independent";

export type DayOption = "today" | "tomorrow" | "weekend";

export type DepartureWindow = "early" | "morning" | "midday";

export type WindHoldRisk = "Low" | "Moderate" | "High";

export type CongestionLevel = "Light" | "Moderate" | "Heavy" | "Severe";

export type ChainControlRisk = "None" | "Possible R1" | "Likely R2";

export interface WeightProfile {
  snow: number;
  weather: number;
  traffic: number;
}

export interface OriginLocation {
  label: string;
  sublabel?: string;
  lat: number;
  lon: number;
  isPreset?: boolean;
}

export type RunDifficulty = "beginner" | "intermediate" | "advanced" | "expert";

export interface RunBreakdown {
  beginner: number;
  intermediate: number;
  advanced: number;
  expert: number;
}

export interface SignatureRun {
  name: string;
  difficulty: RunDifficulty;
}

export interface TrailMapZone {
  name: string;
  elevationFt: number;
  xPct: number;
  yPct: number;
  signatureRuns: SignatureRun[];
}

export interface SkiResort {
  id: string;
  name: string;
  shortName: string;
  region: ResortRegion;
  lat: number;
  lon: number;
  baseElevationFt: number;
  summitElevationFt: number;
  verticalFt: number;
  skiableAcres: number;
  lifts: number;
  runs: number;
  runBreakdown: RunBreakdown;
  trailMapUrl: string;
  zones: TrailMapZone[];
  pass: PassType;
  passDetail: string;
  weekdayTicketUsd: number;
  weekendTicketUsd: number;
  ticketNote: string;
  highwayCorridor: string;
  passElevationFt: number;
  bottleneckFactor: number; // 1.0 = smooth, up to 1.55 = notorious choke point
  windExposure: number; // 1.0 = sheltered trees, up to 1.4 = exposed ridgeline
  website: string;
  character: string;
}

export interface HourlyForecastPoint {
  time: string;
  hourLabel: string;
  tempF: number;
  windMph: number;
  gustMph: number;
  snowfallIn: number;
  precipProb: number;
  cloudCover: number;
  weatherCode: number;
}

export interface DailySnowSummary {
  dateLabel: string;
  snowfallIn: number;
  highTempF: number;
  lowTempF: number;
  maxGustMph: number;
  weatherLabel: string;
}

export interface ResortWeatherSnapshot {
  targetDateLabel: string;
  summitTempF: number;
  baseTempF: number;
  feelsLikeF: number;
  windMph: number;
  gustMph: number;
  snowfall24hIn: number;
  snowfall72hIn: number;
  forecastNext24hIn: number;
  forecastNext72hIn: number;
  snowDepthIn: number;
  freezingLevelFt: number;
  cloudCoverPct: number;
  precipProbPct: number;
  weatherCode: number;
  weatherLabel: string;
  surfaceLabel: string;
  windHoldRisk: WindHoldRisk;
  isRainingAtBase: boolean;
  hourly: HourlyForecastPoint[];
  daily: DailySnowSummary[];
  dataSource: "open-meteo" | "fallback";
}

export interface ResortTrafficSnapshot {
  distanceMiles: number;
  freeFlowMinutes: number;
  estimatedMinutes: number;
  delayMinutes: number;
  congestionLevel: CongestionLevel;
  chainControlRisk: ChainControlRisk;
  corridorSummary: string;
  bestDepartureTip: string;
  source: "live-google" | "live-tomtom" | "osrm-model" | "haversine-model";
}

export interface ResortScoreBreakdown {
  total: number;
  snow: number;
  weather: number;
  traffic: number;
}

export interface ResortEvaluation {
  resort: SkiResort;
  weather: ResortWeatherSnapshot;
  traffic: ResortTrafficSnapshot;
  scores: ResortScoreBreakdown;
  snowReasons: string[];
  weatherReasons: string[];
  trafficReasons: string[];
  verdictTag: string;
  headlineSummary: string;
}

export interface ResortsApiResponse {
  version: string;
  generatedAt: string;
  targetDateLabel: string;
  isWeekend: boolean;
  origin: OriginLocation;
  day: DayOption;
  departure: DepartureWindow;
  trafficMode: "live-google" | "live-tomtom" | "osrm-model" | "haversine-model";
  resorts: Array<{
    resort: SkiResort;
    weather: ResortWeatherSnapshot;
    traffic: ResortTrafficSnapshot;
  }>;
}
