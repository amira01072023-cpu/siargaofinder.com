import { unstable_cache } from "next/cache";

const SIARGAO_LATITUDE = 9.80;
const SIARGAO_LONGITUDE = 126.05;
const MANILA_OFFSET = "+08:00";

type OpenMeteoWeatherResponse = {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
};

type OpenMeteoMarineResponse = {
  hourly?: {
    time?: string[];
    sea_level_height_msl?: Array<number | null>;
  };
};

export type SiargaoTodayData = {
  weather: {
    temperature: number;
    feelsLike: number;
    windSpeed: number;
    condition: string;
  } | null;
  tides: {
    high: { time: string; height: number } | null;
    low: { time: string; height: number } | null;
  } | null;
  updatedLabel: string;
};

function weatherCondition(code: number | undefined) {
  if (code === 0) return "Clear skies";
  if (code === 1 || code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Misty";
  if (code !== undefined && code >= 51 && code <= 67) return "Rain showers";
  if (code !== undefined && code >= 80 && code <= 82) return "Showers";
  if (code !== undefined && code >= 95) return "Thunderstorms";
  return "Island weather";
}

function parseManilaHour(value: string) {
  return new Date(`${value}:00${MANILA_OFFSET}`).getTime();
}

function displayManilaTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(`${value}:00${MANILA_OFFSET}`));
}

function nextTideExtremes(marine: OpenMeteoMarineResponse): SiargaoTodayData["tides"] {
  const times = marine.hourly?.time ?? [];
  const levels = marine.hourly?.sea_level_height_msl ?? [];
  const now = Date.now();
  const start = Math.max(1, times.findIndex((time) => parseManilaHour(time) >= now));

  if (start < 1 || times.length < 3 || levels.length < 3) return null;

  let high: { time: string; height: number } | null = null;
  let low: { time: string; height: number } | null = null;
  const end = Math.min(times.length - 1, start + 26);

  for (let index = start; index < end; index += 1) {
    const previous = levels[index - 1];
    const current = levels[index];
    const following = levels[index + 1];
    if (previous === null || current === null || following === null) continue;

    if (!high && current >= previous && current > following) {
      high = { time: displayManilaTime(times[index]), height: current };
    }
    if (!low && current <= previous && current < following) {
      low = { time: displayManilaTime(times[index]), height: current };
    }
    if (high && low) break;
  }

  return high || low ? { high, low } : null;
}

async function loadSiargaoToday(): Promise<SiargaoTodayData> {
  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.search = new URLSearchParams({
    latitude: String(SIARGAO_LATITUDE),
    longitude: String(SIARGAO_LONGITUDE),
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
    timezone: "Asia/Manila",
  }).toString();

  const marineUrl = new URL("https://marine-api.open-meteo.com/v1/marine");
  marineUrl.search = new URLSearchParams({
    latitude: String(SIARGAO_LATITUDE),
    longitude: String(SIARGAO_LONGITUDE),
    hourly: "sea_level_height_msl",
    forecast_days: "2",
    timezone: "Asia/Manila",
  }).toString();

  const [weatherResult, marineResult] = await Promise.allSettled([
    fetch(weatherUrl, { next: { revalidate: 900 } }).then((response) => response.ok ? response.json() as Promise<OpenMeteoWeatherResponse> : null),
    fetch(marineUrl, { next: { revalidate: 900 } }).then((response) => response.ok ? response.json() as Promise<OpenMeteoMarineResponse> : null),
  ]);

  const weatherResponse = weatherResult.status === "fulfilled" ? weatherResult.value : null;
  const marineResponse = marineResult.status === "fulfilled" ? marineResult.value : null;
  const current = weatherResponse?.current;

  return {
    weather: current?.temperature_2m === undefined
      ? null
      : {
          temperature: Math.round(current.temperature_2m),
          feelsLike: Math.round(current.apparent_temperature ?? current.temperature_2m),
          windSpeed: Math.round(current.wind_speed_10m ?? 0),
          condition: weatherCondition(current.weather_code),
        },
    tides: marineResponse ? nextTideExtremes(marineResponse) : null,
    updatedLabel: "Updates about every 15 minutes",
  };
}

export const getSiargaoToday = unstable_cache(loadSiargaoToday, ["siargao-today-v1"], {
  revalidate: 900,
});
