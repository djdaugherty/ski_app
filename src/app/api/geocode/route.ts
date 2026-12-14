import { NextRequest, NextResponse } from "next/server";
import { ORIGIN_PRESETS } from "@/data/resorts";
import { OriginLocation } from "@/types/ski";

interface OpenMeteoGeoResult {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country_code?: string;
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: ORIGIN_PRESETS.slice(0, 6) });
  }

  const results: OriginLocation[] = [];

  // Match presets first for instant California city lookups
  const qLower = q.toLowerCase();
  for (const preset of ORIGIN_PRESETS) {
    if (
      preset.label.toLowerCase().includes(qLower) ||
      preset.sublabel?.toLowerCase().includes(qLower)
    ) {
      results.push(preset);
    }
  }

  // Handle 5-digit US ZIP code via Zippopotam
  if (/^\d{5}$/.test(q)) {
    try {
      const zipRes = await fetch(`https://api.zippopotam.us/us/${q}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (zipRes.ok) {
        const zipData: {
          places?: Array<{
            "place name": string;
            "state abbreviation": string;
            latitude: string;
            longitude: string;
          }>;
        } = await zipRes.json();
        const first = zipData.places?.[0];
        if (first) {
          results.unshift({
            label: `${first["place name"]}, ${first["state abbreviation"]} ${q}`,
            sublabel: "US Postal Code",
            lat: parseFloat(first.latitude),
            lon: parseFloat(first.longitude),
          });
        }
      }
    } catch {
      // Fall through to Open-Meteo geocoding
    }
  }

  // Query Open-Meteo Geocoding API (free, no key)
  try {
    const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geoUrl.searchParams.set("name", q);
    geoUrl.searchParams.set("count", "8");
    geoUrl.searchParams.set("language", "en");
    geoUrl.searchParams.set("format", "json");
    geoUrl.searchParams.set("countryCode", "US");

    const res = await fetch(geoUrl.toString(), {
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const data: { results?: OpenMeteoGeoResult[] } = await res.json();
      const raw = data.results ?? [];

      // Prioritize CA & NV matches first
      const sorted = [...raw].sort((a, b) => {
        const aScore = a.admin1 === "California" ? 2 : a.admin1 === "Nevada" ? 1 : 0;
        const bScore = b.admin1 === "California" ? 2 : b.admin1 === "Nevada" ? 1 : 0;
        return bScore - aScore;
      });

      for (const item of sorted) {
        const stateLabel = item.admin1 ? `, ${item.admin1}` : "";
        const label = `${item.name}${stateLabel}`;
        const alreadyExists = results.some(
          (r) =>
            Math.abs(r.lat - item.latitude) < 0.03 &&
            Math.abs(r.lon - item.longitude) < 0.03
        );
        if (!alreadyExists) {
          results.push({
            label,
            sublabel: item.country_code ?? "US",
            lat: item.latitude,
            lon: item.longitude,
          });
        }
      }
    }
  } catch {
    // Return preset matches if offline
  }

  return NextResponse.json({ results: results.slice(0, 8) });
}
