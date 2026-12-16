"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Clock,
  Columns3,
  Crosshair,
  MapPin,
  Moon,
  MountainSnow,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sun,
  Ticket,
} from "lucide-react";
import { ORIGIN_PRESETS } from "@/data/resorts";
import { evaluateResorts, formatDuration } from "@/lib/scoring";
import {
  DayOption,
  DepartureWindow,
  OriginLocation,
  PassType,
  ResortsApiResponse,
  WeightProfile,
} from "@/types/ski";
import CompareModal from "./CompareModal";
import ResortCard from "./ResortCard";
import ResortInspector from "./ResortInspector";
import TrailMapModal from "./TrailMapModal";

const themeListeners = new Set<() => void>();
function subscribeTheme(callback: () => void) {
  themeListeners.add(callback);
  return () => {
    themeListeners.delete(callback);
  };
}
function getClientTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
function getServerTheme(): "light" | "dark" {
  return "light";
}

interface SkiDecisionAppProps {
  initialData: ResortsApiResponse;
}

type PriorityPresetKey = "balanced" | "powder" | "bluebird" | "traffic";

const PRIORITY_PRESETS: Record<
  PriorityPresetKey,
  { label: string; weights: WeightProfile }
> = {
  balanced: { label: "Balanced", weights: { snow: 45, weather: 25, traffic: 30 } },
  powder: { label: "Powder Chaser", weights: { snow: 70, weather: 15, traffic: 15 } },
  bluebird: { label: "Bluebird Cruiser", weights: { snow: 30, weather: 50, traffic: 20 } },
  traffic: { label: "Beat Traffic", weights: { snow: 25, weather: 20, traffic: 55 } },
};

const QUICK_ORIGIN_LABELS = [
  "San Francisco, CA",
  "San Jose, CA",
  "Sacramento, CA",
  "Reno, NV",
  "Truckee, CA",
  "Los Angeles, CA",
];

function trafficModeBadge(mode: ResortsApiResponse["trafficMode"]): string {
  switch (mode) {
    case "live-google":
      return "Live Google Traffic + Open-Meteo";
    case "live-tomtom":
      return "Live TomTom Traffic + Open-Meteo";
    case "osrm-model":
      return "Open-Meteo Live Snow + OSRM Corridor Model";
    default:
      return "Open-Meteo Live Snow + Mountain Route Model";
  }
}

export default function SkiDecisionApp({ initialData }: SkiDecisionAppProps) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getClientTheme,
    getServerTheme
  );

  const handleToggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("first-chair-theme", next);
    } catch {
      // Ignore storage failures in restricted contexts
    }
    themeListeners.forEach((cb) => cb());
  };

  const [data, setData] = useState<ResortsApiResponse>(initialData);
  const [origin, setOrigin] = useState<OriginLocation>(initialData.origin);
  const [day, setDay] = useState<DayOption>(initialData.day);
  const [departure, setDeparture] = useState<DepartureWindow>(initialData.departure);

  const [weights, setWeights] = useState<WeightProfile>(
    PRIORITY_PRESETS.balanced.weights
  );
  const [activePreset, setActivePreset] = useState<PriorityPresetKey | "custom">(
    "balanced"
  );

  const [passFilter, setPassFilter] = useState<"All" | PassType>("All");
  const [regionFilter, setRegionFilter] = useState<string>("All");
  const [maxDriveHours, setMaxDriveHours] = useState<number>(8);
  const [maxTicketUsd, setMaxTicketUsd] = useState<number>(0);

  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Origin search dropdown state
  const [searchQuery, setSearchQuery] = useState(initialData.origin.label);
  const [searchResults, setSearchResults] = useState<OriginLocation[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  // Selection, Comparison & Trail Map Modal
  const [selectedResortId, setSelectedResortId] = useState<string>("");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [trailMapResortId, setTrailMapResortId] = useState<string | null>(null);

  const fetchResorts = useCallback(
    async (
      nextOrigin: OriginLocation,
      nextDay: DayOption,
      nextDeparture: DepartureWindow
    ) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({
          lat: String(nextOrigin.lat),
          lon: String(nextOrigin.lon),
          label: nextOrigin.label,
          day: nextDay,
          departure: nextDeparture,
        });
        const res = await fetch(`/api/resorts?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load resort telemetry");
        const json: ResortsApiResponse = await res.json();
        setData(json);
      } catch {
        setErrorMsg(
          "Could not refresh live weather or routing data. Showing most recent snapshot."
        );
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Close origin dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const trimmedQuery = searchQuery.trim();
  const shouldFetchGeocode =
    showDropdown && trimmedQuery.length >= 2 && trimmedQuery !== origin.label;

  // Debounced geocoding lookup when typing in origin input
  useEffect(() => {
    if (!shouldFetchGeocode) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json: { results: OriginLocation[] } = await res.json();
          setSearchResults(json.results);
        }
      } catch {
        // Ignore aborted or offline requests
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, shouldFetchGeocode]);

  const displayedSearchResults = shouldFetchGeocode
    ? searchResults.length > 0
      ? searchResults
      : ORIGIN_PRESETS
    : ORIGIN_PRESETS;

  const handleSelectOrigin = (nextOrigin: OriginLocation) => {
    setOrigin(nextOrigin);
    setSearchQuery(nextOrigin.label);
    setShowDropdown(false);
    fetchResorts(nextOrigin, day, departure);
  };

  const handleUseMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg("Browser geolocation is unavailable. Type any city or ZIP code instead.");
      return;
    }
    setIsLocating(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextOrigin: OriginLocation = {
          label: `My Location (${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°)`,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        setIsLocating(false);
        handleSelectOrigin(nextOrigin);
      },
      () => {
        setIsLocating(false);
        setErrorMsg(
          "Location access was denied. Pick a California city or enter a ZIP code above."
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleDayChange = (nextDay: DayOption) => {
    setDay(nextDay);
    fetchResorts(origin, nextDay, departure);
  };

  const handleDepartureChange = (nextDeparture: DepartureWindow) => {
    setDeparture(nextDeparture);
    fetchResorts(origin, day, nextDeparture);
  };

  const handlePresetClick = (presetKey: PriorityPresetKey) => {
    setActivePreset(presetKey);
    setWeights(PRIORITY_PRESETS[presetKey].weights);
  };

  const handleWeightSlider = (key: keyof WeightProfile, value: number) => {
    setActivePreset("custom");
    setWeights((prev) => ({ ...prev, [key]: value }));
  };

  // Compute live ranked evaluations client-side so slider/filter changes are instant (0ms!)
  const allEvaluations = useMemo(
    () => evaluateResorts(data.resorts, weights),
    [data.resorts, weights]
  );

  const filteredEvaluations = useMemo(() => {
    return allEvaluations.filter((item) => {
      if (passFilter !== "All" && item.resort.pass !== passFilter) return false;
      if (regionFilter === "Lake Tahoe") {
        if (
          item.resort.region !== "North Tahoe" &&
          item.resort.region !== "South Tahoe"
        ) {
          return false;
        }
      } else if (regionFilter !== "All" && item.resort.region !== regionFilter) {
        return false;
      }
      if (maxDriveHours < 8 && item.traffic.estimatedMinutes > maxDriveHours * 60) {
        return false;
      }
      if (maxTicketUsd > 0) {
        const ticketPrice = data.isWeekend
          ? item.resort.weekendTicketUsd
          : item.resort.weekdayTicketUsd;
        if (ticketPrice > maxTicketUsd) return false;
      }
      return true;
    });
  }, [allEvaluations, passFilter, regionFilter, maxDriveHours, maxTicketUsd, data.isWeekend]);

  const topPick = filteredEvaluations[0] ?? allEvaluations[0] ?? null;

  const activeSelectedId = useMemo(() => {
    if (
      selectedResortId &&
      filteredEvaluations.some((e) => e.resort.id === selectedResortId)
    ) {
      return selectedResortId;
    }
    return filteredEvaluations[0]?.resort.id ?? "";
  }, [selectedResortId, filteredEvaluations]);

  const selectedEvaluation = useMemo(
    () =>
      filteredEvaluations.find((e) => e.resort.id === activeSelectedId) ??
      filteredEvaluations[0] ??
      null,
    [filteredEvaluations, activeSelectedId]
  );

  const comparedEvaluations = useMemo(
    () =>
      compareIds
        .map((id) => allEvaluations.find((e) => e.resort.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [compareIds, allEvaluations]
  );

  const toggleCompare = (resortId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(resortId)) return prev.filter((id) => id !== resortId);
      if (prev.length >= 3) return [...prev.slice(1), resortId];
      return [...prev, resortId];
    });
  };

  // Normalize weights to display crisp percentages
  const weightSum = Math.max(1, weights.snow + weights.weather + weights.traffic);
  const snowPct = Math.round((weights.snow / weightSum) * 100);
  const weatherPct = Math.round((weights.weather / weightSum) * 100);
  const trafficPct = Math.max(0, 100 - snowPct - weatherPct);

  const topPickTicketUsd = topPick
    ? data.isWeekend
      ? topPick.resort.weekendTicketUsd
      : topPick.resort.weekdayTicketUsd
    : null;

  return (
    <div className="page-shell">
      {/* Top Navigation */}
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand-mark">
            <div className="brand-icon" aria-hidden="true">
              <MountainSnow size={19} />
            </div>
            <div>
              <div className="brand-title-row">
                <div className="brand-title">First Chair</div>
                <span className="version-badge" id="app-version-badge">
                  v{data.version}
                </span>
              </div>
              <div className="brand-sub">Lake Tahoe &amp; California Ski Decision Engine</div>
            </div>
          </div>

          <div className="nav-meta">
            <span className="data-source-tag">
              {trafficModeBadge(data.trafficMode)}
            </span>
            <button
              type="button"
              id="theme-toggle-btn"
              className="theme-toggle-btn"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <button
              type="button"
              id="refresh-telemetry-btn"
              className="refresh-btn"
              onClick={() => fetchResorts(origin, day, departure)}
              disabled={isLoading}
            >
              <RefreshCw size={13} className={isLoading ? "spin" : ""} />
              {isLoading ? "Updating..." : "Refresh"}
            </button>
          </div>
        </div>
      </header>

      {/* Alpine Hero + Live #1 Verdict Dispatch */}
      <section className="hero-band">
        <div className="hero-inner">
          <div>
            <p className="hero-kicker">
              Sierra Dispatch · {data.targetDateLabel} · From {origin.label}
            </p>
            <h1 className="hero-heading">
              Pick the right mountain before you hit the highway.
            </h1>
            <p className="hero-subtitle">
              Real elevation-adjusted snowfall, summit wind-hold risk, lift ticket
              costs, and California mountain pass traffic ranked dynamically for your
              departure time and priorities.
            </p>
          </div>

          {topPick && (
            <div className="verdict-card" aria-label="Recommended top ski resort">
              <div className="verdict-header">
                <div>
                  <div className="verdict-eyebrow">
                    #1 Recommended Today · {topPick.resort.region}
                  </div>
                  <h2 className="verdict-resort-name">{topPick.resort.name}</h2>
                  <div className="verdict-meta">
                    {topPick.resort.passDetail} · Est. ${topPickTicketUsd}/day ·{" "}
                    {topPick.resort.highwayCorridor}
                  </div>
                </div>
                <div className="verdict-score-box">
                  <span className="verdict-score-value">
                    {topPick.scores.total}
                  </span>
                  <span className="verdict-score-label">Verdict</span>
                </div>
              </div>

              <div className="verdict-stats">
                <div>
                  <div className="verdict-stat-label">Snow Quality</div>
                  <div className="verdict-stat-value">
                    {topPick.weather.snowfall24hIn > 0
                      ? `${topPick.weather.snowfall24hIn.toFixed(1)}" / 24h`
                      : `${topPick.weather.snowDepthIn}" base`}
                  </div>
                  <div className="verdict-stat-sub">
                    {topPick.weather.surfaceLabel}
                  </div>
                </div>
                <div>
                  <div className="verdict-stat-label">Summit Weather</div>
                  <div className="verdict-stat-value">
                    {Math.round(topPick.weather.summitTempF)}°F ·{" "}
                    {Math.round(topPick.weather.gustMph)} mph
                  </div>
                  <div className="verdict-stat-sub">
                    {topPick.weather.windHoldRisk} wind-hold risk
                  </div>
                </div>
                <div>
                  <div className="verdict-stat-label">Drive &amp; Traffic</div>
                  <div className="verdict-stat-value">
                    {formatDuration(topPick.traffic.estimatedMinutes)}
                  </div>
                  <div className="verdict-stat-sub">
                    +{topPick.traffic.delayMinutes}m delay · {topPick.traffic.congestionLevel}
                  </div>
                </div>
              </div>

              <div className="verdict-footer">
                <p className="verdict-reason">
                  {topPick.snowReasons[0]}. {topPick.trafficReasons[0]}.
                </p>
                <button
                  type="button"
                  id="verdict-inspect-btn"
                  className="verdict-cta"
                  onClick={() => {
                    setSelectedResortId(topPick.resort.id);
                    document
                      .getElementById("results-workspace")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Inspect <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Controls + Workspace */}
      <main className="main-container">
        {errorMsg && (
          <div className="status-banner" role="alert">
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Unified Decision Controls */}
        <section className="control-panel" aria-label="Trip settings and ranking weights">
          <div className="control-row-primary">
            {/* Origin Picker */}
            <div className="control-group" ref={searchWrapRef}>
              <label htmlFor="origin-search-input" className="control-label">
                <MapPin size={12} /> Starting Location
              </label>
              <div className="origin-search-wrap">
                <div className="origin-input-box">
                  <Search size={15} className="origin-input-icon" />
                  <input
                    id="origin-search-input"
                    type="text"
                    className="origin-input"
                    value={searchQuery}
                    placeholder="City or ZIP code (e.g. Oakland, 94107)"
                    onFocus={() => setShowDropdown(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowDropdown(true);
                    }}
                    autoComplete="off"
                  />
                  {showDropdown && displayedSearchResults.length > 0 && (
                    <div className="origin-dropdown" role="listbox">
                      {displayedSearchResults.map((loc) => (
                        <button
                          key={`${loc.label}-${loc.lat}`}
                          type="button"
                          className="origin-option"
                          onClick={() => handleSelectOrigin(loc)}
                        >
                          <span className="origin-option-label">{loc.label}</span>
                          {loc.sublabel && (
                            <span className="origin-option-sub">{loc.sublabel}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  id="use-geolocation-btn"
                  className="geo-btn"
                  onClick={handleUseMyLocation}
                  disabled={isLocating}
                  title="Use browser GPS location"
                >
                  <Crosshair size={14} />
                  {isLocating ? "Locating..." : "Near Me"}
                </button>
              </div>

              <div className="quick-cities-strip">
                <span className="quick-city-label">Quick start:</span>
                {ORIGIN_PRESETS.filter((p) =>
                  QUICK_ORIGIN_LABELS.includes(p.label)
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`quick-city-btn ${
                      origin.label === preset.label ? "active" : ""
                    }`}
                    onClick={() => handleSelectOrigin(preset)}
                  >
                    {preset.label.replace(/, (CA|NV)$/, "")}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Ski Day */}
            <div className="control-group">
              <span className="control-label">
                <Calendar size={12} /> Ski Day
              </span>
              <div className="segmented" role="group" aria-label="Target ski day">
                {(
                  [
                    { key: "today", label: "Today" },
                    { key: "tomorrow", label: "Tomorrow" },
                    { key: "weekend", label: "Weekend" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    id={`day-opt-${opt.key}`}
                    className={`segmented-btn ${day === opt.key ? "active" : ""}`}
                    onClick={() => handleDayChange(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Departure Time */}
            <div className="control-group">
              <span className="control-label">
                <Clock size={12} /> Leave Time
              </span>
              <div className="segmented" role="group" aria-label="Departure time window">
                {(
                  [
                    { key: "early", label: "5:30 AM" },
                    { key: "morning", label: "7:30 AM" },
                    { key: "midday", label: "9:30 AM" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    id={`dep-opt-${opt.key}`}
                    className={`segmented-btn ${departure === opt.key ? "active" : ""}`}
                    onClick={() => handleDepartureChange(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pass Filter */}
            <div className="control-group">
              <label htmlFor="pass-filter-select" className="control-label">
                Pass
              </label>
              <select
                id="pass-filter-select"
                className="select-input"
                value={passFilter}
                onChange={(e) => setPassFilter(e.target.value as "All" | PassType)}
              >
                <option value="All">All Passes</option>
                <option value="Ikon">Ikon Pass</option>
                <option value="Epic">Epic Pass</option>
                <option value="Independent">Independent / Cali</option>
              </select>
            </div>
          </div>

          {/* Secondary Row: Priority Weights & Additional Filters */}
          <div className="control-row-secondary">
            <div>
              <div className="priority-header">
                <span className="control-label">
                  <SlidersHorizontal size={12} /> Ranking Priorities
                </span>
                <div className="preset-chips">
                  {(Object.keys(PRIORITY_PRESETS) as PriorityPresetKey[]).map(
                    (key) => (
                      <button
                        key={key}
                        type="button"
                        id={`preset-${key}`}
                        className={`chip-btn ${activePreset === key ? "active" : ""}`}
                        onClick={() => handlePresetClick(key)}
                      >
                        {PRIORITY_PRESETS[key].label}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="sliders-grid">
                <div className="slider-item">
                  <div className="slider-label-row">
                    <label htmlFor="weight-snow">Snow Quality</label>
                    <span className="slider-pct">{snowPct}%</span>
                  </div>
                  <input
                    id="weight-snow"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weights.snow}
                    onChange={(e) =>
                      handleWeightSlider("snow", Number(e.target.value))
                    }
                    className="range-input"
                  />
                </div>

                <div className="slider-item">
                  <div className="slider-label-row">
                    <label htmlFor="weight-weather">Weather &amp; Wind</label>
                    <span className="slider-pct">{weatherPct}%</span>
                  </div>
                  <input
                    id="weight-weather"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weights.weather}
                    onChange={(e) =>
                      handleWeightSlider("weather", Number(e.target.value))
                    }
                    className="range-input"
                  />
                </div>

                <div className="slider-item">
                  <div className="slider-label-row">
                    <label htmlFor="weight-traffic">Traffic &amp; Drive</label>
                    <span className="slider-pct">{trafficPct}%</span>
                  </div>
                  <input
                    id="weight-traffic"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={weights.traffic}
                    onChange={(e) =>
                      handleWeightSlider("traffic", Number(e.target.value))
                    }
                    className="range-input"
                  />
                </div>
              </div>
            </div>

            <div className="filters-grid">
              <div className="control-group" style={{ flex: "1 1 150px" }}>
                <label htmlFor="region-filter-select" className="control-label">
                  Mountain Zone
                </label>
                <select
                  id="region-filter-select"
                  className="select-input"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                >
                  <option value="All">All California (18)</option>
                  <option value="Lake Tahoe">All Lake Tahoe (10)</option>
                  <option value="North Tahoe">North Tahoe (7)</option>
                  <option value="South Tahoe">South Tahoe (3)</option>
                  <option value="Eastern Sierra">Eastern Sierra (2)</option>
                  <option value="Central Sierra">Central Sierra (3)</option>
                  <option value="Northern CA">Northern CA (1)</option>
                  <option value="Southern CA">Southern CA (2)</option>
                </select>
              </div>

              <div className="control-group" style={{ flex: "1 1 135px" }}>
                <label htmlFor="ticket-filter-select" className="control-label">
                  <Ticket size={12} /> Max Ticket
                </label>
                <select
                  id="ticket-filter-select"
                  className="select-input"
                  value={maxTicketUsd}
                  onChange={(e) => setMaxTicketUsd(Number(e.target.value))}
                >
                  <option value={0}>Any Price</option>
                  <option value={150}>≤ $150 / day</option>
                  <option value={200}>≤ $200 / day</option>
                  <option value={250}>≤ $250 / day</option>
                </select>
              </div>

              <div className="control-group" style={{ flex: "1 1 150px" }}>
                <div className="slider-label-row">
                  <label htmlFor="max-drive-slider" className="control-label">
                    Max Drive
                  </label>
                  <span className="slider-pct">
                    {maxDriveHours >= 8 ? "Any" : `≤ ${maxDriveHours}h`}
                  </span>
                </div>
                <input
                  id="max-drive-slider"
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  value={maxDriveHours}
                  onChange={(e) => setMaxDriveHours(Number(e.target.value))}
                  className="range-input"
                  style={{ marginTop: 6 }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Ranked Resort List + Sticky Inspector/Map */}
        <section id="results-workspace" className="workspace-grid">
          <div>
            <div className="results-header">
              <div>
                <h2 className="results-title">
                  Ranked Resorts for {data.targetDateLabel}
                </h2>
                <span className="results-count">
                  Showing {filteredEvaluations.length} of {allEvaluations.length}{" "}
                  California resorts from {origin.label}
                </span>
              </div>

              {compareIds.length >= 2 && (
                <button
                  type="button"
                  id="open-compare-modal-btn"
                  className="compare-bar-btn"
                  onClick={() => setShowCompareModal(true)}
                >
                  <Columns3 size={14} />
                  Compare ({compareIds.length})
                </button>
              )}
            </div>

            {filteredEvaluations.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: "0 0 12px", fontWeight: 600 }}>
                  No resorts match your current pass, region, ticket price, and
                  drive-time filters.
                </p>
                <button
                  type="button"
                  className="verdict-cta"
                  onClick={() => {
                    setPassFilter("All");
                    setRegionFilter("All");
                    setMaxDriveHours(8);
                    setMaxTicketUsd(0);
                  }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="resort-list">
                {filteredEvaluations.map((evaluation, idx) => (
                  <ResortCard
                    key={evaluation.resort.id}
                    evaluation={evaluation}
                    rank={idx + 1}
                    isWeekend={data.isWeekend}
                    isSelected={evaluation.resort.id === activeSelectedId}
                    isCompared={compareIds.includes(evaluation.resort.id)}
                    onSelect={() => setSelectedResortId(evaluation.resort.id)}
                    onToggleCompare={() => toggleCompare(evaluation.resort.id)}
                    onOpenTrailMap={() => setTrailMapResortId(evaluation.resort.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <ResortInspector
            selected={selectedEvaluation}
            allEvaluations={filteredEvaluations}
            origin={origin}
            isWeekend={data.isWeekend}
            onSelectResort={(id) => setSelectedResortId(id)}
            onOpenTrailMap={(id) => setTrailMapResortId(id)}
          />
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>
            First Chair <strong className="mono">v{data.version}</strong> · Live summit
            telemetry from Open-Meteo · Drive baseline from OSRM with Sierra corridor
            &amp; chain-control modeling · Lift ticket prices are estimated adult 1-day
            rates.
          </span>
          <span>
            Optional live traffic: set <code>GOOGLE_MAPS_API_KEY</code> in{" "}
            <code>.env.local</code> to switch from corridor modeling to live Google
            Routes traffic.
          </span>
        </div>
      </footer>

      {showCompareModal && (
        <CompareModal
          resorts={comparedEvaluations}
          isWeekend={data.isWeekend}
          onClose={() => setShowCompareModal(false)}
          onRemove={(id) => {
            const next = compareIds.filter((c) => c !== id);
            setCompareIds(next);
            if (next.length < 2) setShowCompareModal(false);
          }}
        />
      )}

      {trailMapResortId && (() => {
        const target = allEvaluations.find((e) => e.resort.id === trailMapResortId)?.resort;
        return target ? (
          <TrailMapModal
            resort={target}
            onClose={() => setTrailMapResortId(null)}
          />
        ) : null;
      })()}
    </div>
  );
}
