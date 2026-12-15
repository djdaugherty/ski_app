import SkiDecisionApp from "@/components/SkiDecisionApp";
import { CALIFORNIA_RESORTS, ORIGIN_PRESETS } from "@/data/resorts";
import { fetchAllResortTraffic } from "@/lib/traffic";
import { APP_VERSION } from "@/lib/version";
import { fetchAllResortWeather } from "@/lib/weather";
import { ResortsApiResponse } from "@/types/ski";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const defaultOrigin = ORIGIN_PRESETS[0]; // San Francisco, CA
  const day = "today" as const;
  const departure = "morning" as const;

  const { targetDateLabel, isWeekend, weatherByResortId } =
    await fetchAllResortWeather(day);

  const { trafficMode, trafficByResortId } = await fetchAllResortTraffic(
    defaultOrigin.lat,
    defaultOrigin.lon,
    weatherByResortId,
    isWeekend,
    departure
  );

  const initialData: ResortsApiResponse = {
    version: APP_VERSION,
    generatedAt: new Date().toISOString(),
    targetDateLabel,
    isWeekend,
    origin: defaultOrigin,
    day,
    departure,
    trafficMode,
    resorts: CALIFORNIA_RESORTS.map((resort) => ({
      resort,
      weather: weatherByResortId.get(resort.id)!,
      traffic: trafficByResortId.get(resort.id)!,
    })),
  };

  return <SkiDecisionApp initialData={initialData} />;
}
