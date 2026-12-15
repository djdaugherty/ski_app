import { NextRequest, NextResponse } from "next/server";
import { CALIFORNIA_RESORTS, ORIGIN_PRESETS } from "@/data/resorts";
import { fetchAllResortTraffic } from "@/lib/traffic";
import { APP_VERSION } from "@/lib/version";
import { fetchAllResortWeather } from "@/lib/weather";
import { DayOption, DepartureWindow, ResortsApiResponse } from "@/types/ski";

const VALID_DAYS = new Set<DayOption>(["today", "tomorrow", "weekend"]);
const VALID_DEPARTURES = new Set<DepartureWindow>(["early", "morning", "midday"]);

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const defaultOrigin = ORIGIN_PRESETS[0];

  const latParam = parseFloat(sp.get("lat") ?? "");
  const lonParam = parseFloat(sp.get("lon") ?? "");
  const lat = Number.isFinite(latParam) && latParam >= -90 && latParam <= 90
    ? latParam
    : defaultOrigin.lat;
  const lon = Number.isFinite(lonParam) && lonParam >= -180 && lonParam <= 180
    ? lonParam
    : defaultOrigin.lon;
  const label = (sp.get("label") ?? defaultOrigin.label).slice(0, 80);

  const rawDay = (sp.get("day") ?? "today") as DayOption;
  const day: DayOption = VALID_DAYS.has(rawDay) ? rawDay : "today";

  const rawDeparture = (sp.get("departure") ?? "morning") as DepartureWindow;
  const departure: DepartureWindow = VALID_DEPARTURES.has(rawDeparture)
    ? rawDeparture
    : "morning";

  const { targetDateLabel, isWeekend, weatherByResortId } =
    await fetchAllResortWeather(day);

  const { trafficMode, trafficByResortId } = await fetchAllResortTraffic(
    lat,
    lon,
    weatherByResortId,
    isWeekend,
    departure
  );

  const payload: ResortsApiResponse = {
    version: APP_VERSION,
    generatedAt: new Date().toISOString(),
    targetDateLabel,
    isWeekend,
    origin: {
      label,
      lat,
      lon,
    },
    day,
    departure,
    trafficMode,
    resorts: CALIFORNIA_RESORTS.map((resort) => ({
      resort,
      weather: weatherByResortId.get(resort.id)!,
      traffic: trafficByResortId.get(resort.id)!,
    })),
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, max-age=180, stale-while-revalidate=300",
    },
  });
}
