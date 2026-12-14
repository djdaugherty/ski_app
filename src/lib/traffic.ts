import { CALIFORNIA_RESORTS } from "@/data/resorts";
import {
  ChainControlRisk,
  CongestionLevel,
  DepartureWindow,
  ResortTrafficSnapshot,
  ResortWeatherSnapshot,
  SkiResort,
} from "@/types/ski";

interface RouteMatrixResult {
  distanceMiles: number;
  freeFlowMinutes: number;
  liveMinutes?: number;
  source: "live-google" | "live-tomtom" | "osrm-model" | "haversine-model";
}

interface RouteCacheEntry {
  expiresAt: number;
  matrix: Map<string, RouteMatrixResult>;
  source: "live-google" | "live-tomtom" | "osrm-model" | "haversine-model";
}

const ROUTE_CACHE_TTL_MS = 10 * 60 * 1000;
const routeCache = new Map<string, RouteCacheEntry>();

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildHaversineMatrix(
  originLat: number,
  originLon: number
): Map<string, RouteMatrixResult> {
  const map = new Map<string, RouteMatrixResult>();
  for (const resort of CALIFORNIA_RESORTS) {
    const straight = haversineMiles(originLat, originLon, resort.lat, resort.lon);
    // Mountain highway winding factor (~1.28x straight line) at ~49 mph average
    const roadMiles = Math.max(4, Math.round(straight * 1.28));
    const freeFlowMinutes = Math.max(10, Math.round((roadMiles / 49) * 60));
    map.set(resort.id, {
      distanceMiles: roadMiles,
      freeFlowMinutes,
      source: "haversine-model",
    });
  }
  return map;
}

async function fetchGoogleRouteMatrix(
  originLat: number,
  originLon: number,
  apiKey: string
): Promise<Map<string, RouteMatrixResult> | null> {
  try {
    const body = {
      origins: [
        {
          waypoint: {
            location: { latLng: { latitude: originLat, longitude: originLon } },
          },
        },
      ],
      destinations: CALIFORNIA_RESORTS.map((r) => ({
        waypoint: {
          location: { latLng: { latitude: r.lat, longitude: r.lon } },
        },
      })),
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
    };

    const res = await fetch(
      "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask":
            "originIndex,destinationIndex,duration,staticDuration,distanceMeters,status",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) return null;
    const rows: Array<{
      destinationIndex: number;
      distanceMeters?: number;
      duration?: string;
      staticDuration?: string;
    }> = await res.json();

    const map = new Map<string, RouteMatrixResult>();
    for (const row of rows) {
      const resort = CALIFORNIA_RESORTS[row.destinationIndex];
      if (!resort || !row.distanceMeters || !row.duration) continue;
      const liveSec = parseInt(row.duration.replace("s", ""), 10);
      const staticSec = parseInt(
        (row.staticDuration ?? row.duration).replace("s", ""),
        10
      );
      map.set(resort.id, {
        distanceMiles: Math.max(1, Math.round(row.distanceMeters / 1609.344)),
        freeFlowMinutes: Math.max(5, Math.round(staticSec / 60)),
        liveMinutes: Math.max(5, Math.round(liveSec / 60)),
        source: "live-google",
      });
    }
    return map.size === CALIFORNIA_RESORTS.length ? map : null;
  } catch {
    return null;
  }
}

async function fetchOsrmMatrix(
  originLat: number,
  originLon: number
): Promise<Map<string, RouteMatrixResult> | null> {
  try {
    const coords = [
      `${originLon.toFixed(5)},${originLat.toFixed(5)}`,
      ...CALIFORNIA_RESORTS.map((r) => `${r.lon.toFixed(5)},${r.lat.toFixed(5)}`),
    ].join(";");

    const url = `https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=duration,distance`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "FirstChairSkiApp/1.0",
      },
    });

    if (!res.ok) return null;
    const data: {
      code: string;
      durations?: Array<Array<number | null>>;
      distances?: Array<Array<number | null>>;
    } = await res.json();

    if (data.code !== "Ok" || !data.durations?.[0] || !data.distances?.[0]) {
      return null;
    }

    const durations = data.durations[0];
    const distances = data.distances[0];
    const map = new Map<string, RouteMatrixResult>();

    CALIFORNIA_RESORTS.forEach((resort, idx) => {
      const durSec = durations[idx + 1];
      const distM = distances[idx + 1];
      if (typeof durSec === "number" && typeof distM === "number") {
        map.set(resort.id, {
          distanceMiles: Math.max(1, Math.round(distM / 1609.344)),
          freeFlowMinutes: Math.max(5, Math.round(durSec / 60)),
          source: "osrm-model",
        });
      }
    });

    return map.size >= CALIFORNIA_RESORTS.length - 2 ? map : null;
  } catch {
    return null;
  }
}

function estimateChainControl(
  resort: SkiResort,
  weather: ResortWeatherSnapshot
): ChainControlRisk {
  const activeSnow = weather.forecastNext24hIn;
  const recentSnow = weather.snowfall24hIn;
  const freezingNearPass = weather.freezingLevelFt <= resort.passElevationFt + 350;

  if (
    freezingNearPass &&
    (activeSnow >= 4 || (recentSnow >= 8 && weather.precipProbPct >= 50))
  ) {
    return "Likely R2";
  }
  if (
    freezingNearPass &&
    (activeSnow >= 1.5 || recentSnow >= 4 || (weather.precipProbPct >= 55 && weather.summitTempF <= 31))
  ) {
    return "Possible R1";
  }
  return "None";
}

function buildTrafficSnapshot(
  resort: SkiResort,
  route: RouteMatrixResult,
  weather: ResortWeatherSnapshot,
  isWeekend: boolean,
  departure: DepartureWindow
): ResortTrafficSnapshot {
  const chainControlRisk = estimateChainControl(resort, weather);

  let delayMinutes: number;
  if (typeof route.liveMinutes === "number") {
    delayMinutes = Math.max(0, route.liveMinutes - route.freeFlowMinutes);
  } else {
    // California ski corridor traffic model
    const baseCorridorDelay =
      route.freeFlowMinutes <= 45
        ? 3
        : Math.min(14, route.freeFlowMinutes * 0.055);

    const dayMultiplier = isWeekend ? 1.45 : 0.72;
    const departureMultiplier =
      departure === "early" ? 0.35 : departure === "morning" ? 1.25 : 0.9;

    const powderSurge =
      weather.snowfall24hIn >= 10
        ? 1.55
        : weather.snowfall24hIn >= 5
        ? 1.28
        : 1.0;

    const chainPenaltyMin =
      chainControlRisk === "Likely R2"
        ? Math.round(28 * resort.bottleneckFactor)
        : chainControlRisk === "Possible R1"
        ? Math.round(12 * resort.bottleneckFactor)
        : 0;

    delayMinutes = Math.round(
      baseCorridorDelay *
        resort.bottleneckFactor *
        dayMultiplier *
        departureMultiplier *
        powderSurge +
        chainPenaltyMin
    );
  }

  const estimatedMinutes = route.freeFlowMinutes + delayMinutes;

  let congestionLevel: CongestionLevel = "Light";
  if (delayMinutes >= 45) congestionLevel = "Severe";
  else if (delayMinutes >= 26) congestionLevel = "Heavy";
  else if (delayMinutes >= 14) congestionLevel = "Moderate";

  let bestDepartureTip = "Depart by 6:00 AM to cruise past mountain pass checkpoints.";
  if (departure === "early") {
    bestDepartureTip =
      chainControlRisk === "None"
        ? "Early-bird window beats 80% of ski corridor congestion."
        : "Early departure avoids peak backups, but pack chains/AWD for pass checkpoints.";
  } else if (congestionLevel === "Severe" || congestionLevel === "Heavy") {
    bestDepartureTip = `Leaving before 6:00 AM can save ~${Math.max(
      15,
      Math.round(delayMinutes * 0.55)
    )} min on ${resort.highwayCorridor}.`;
  } else if (congestionLevel === "Moderate") {
    bestDepartureTip = `Expect mild slowdowns approaching ${resort.shortName}; arrive by 8:15 AM for easier parking.`;
  }

  const corridorSummary =
    chainControlRisk === "Likely R2"
      ? `${resort.highwayCorridor} · High chain-control likelihood over ${resort.passElevationFt.toLocaleString()} ft`
      : chainControlRisk === "Possible R1"
      ? `${resort.highwayCorridor} · Carry chains (${resort.passElevationFt.toLocaleString()} ft pass)`
      : `${resort.highwayCorridor} · Dry/clear mountain pass expected`;

  return {
    distanceMiles: route.distanceMiles,
    freeFlowMinutes: route.freeFlowMinutes,
    estimatedMinutes,
    delayMinutes,
    congestionLevel,
    chainControlRisk,
    corridorSummary,
    bestDepartureTip,
    source: route.source,
  };
}

export async function fetchAllResortTraffic(
  originLat: number,
  originLon: number,
  weatherByResortId: Map<string, ResortWeatherSnapshot>,
  isWeekend: boolean,
  departure: DepartureWindow
): Promise<{
  trafficMode: "live-google" | "live-tomtom" | "osrm-model" | "haversine-model";
  trafficByResortId: Map<string, ResortTrafficSnapshot>;
}> {
  const cacheKey = `${originLat.toFixed(2)},${originLon.toFixed(2)}`;
  const now = Date.now();
  let matrix: Map<string, RouteMatrixResult> | null = null;
  let trafficMode: "live-google" | "live-tomtom" | "osrm-model" | "haversine-model" =
    "osrm-model";

  const cached = routeCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    matrix = cached.matrix;
    trafficMode = cached.source;
  } else {
    const googleKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
    if (googleKey) {
      matrix = await fetchGoogleRouteMatrix(originLat, originLon, googleKey);
      if (matrix) trafficMode = "live-google";
    }

    if (!matrix) {
      matrix = await fetchOsrmMatrix(originLat, originLon);
      if (matrix) trafficMode = "osrm-model";
    }

    if (!matrix) {
      matrix = buildHaversineMatrix(originLat, originLon);
      trafficMode = "haversine-model";
    }

    routeCache.set(cacheKey, {
      expiresAt: now + ROUTE_CACHE_TTL_MS,
      matrix,
      source: trafficMode,
    });
  }

  const fallbackMatrix = buildHaversineMatrix(originLat, originLon);
  const trafficByResortId = new Map<string, ResortTrafficSnapshot>();

  for (const resort of CALIFORNIA_RESORTS) {
    const route = matrix.get(resort.id) ?? fallbackMatrix.get(resort.id)!;
    const weather = weatherByResortId.get(resort.id)!;
    trafficByResortId.set(
      resort.id,
      buildTrafficSnapshot(resort, route, weather, isWeekend, departure)
    );
  }

  return { trafficMode, trafficByResortId };
}
